import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { streamAppAssistant } from './server/ai.ts';
import type { AssistantMessage } from './server/ai.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  getOrCreateUser,
  loadWorkspaceState,
  saveWorkspaceState,
} from './src/db/hris.ts';
import {
  authorizeDevice,
  deleteFingerprintDevice,
  getFingerprintStatusForAdmin,
  ingestAdmsPunches,
  parseAdmsAttlogBody,
  recordAdmsHeartbeat,
  registerFingerprintDevice,
  resyncWorkspaceFingerprintLogs,
  simulateTestPunchForAdmin,
  updateFingerprintDeviceActive,
} from './src/db/fingerprint.ts';
import type { HrisState } from './src/types/hris.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// =========================================================================
// Solution X105 / ZKTeco iClock ADMS Cloud Receiver (Machine Push Protocol)
// =========================================================================
const admsTextParser = express.text({
  type: ['text/*', 'application/octet-stream'],
  limit: '1mb',
});

function extractClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function extractDeviceToken(req: express.Request): string | undefined {
  const headerToken = req.headers['x-device-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  if (typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return undefined;
}

// Handshake / Device options request
app.get('/iclock/cdata', async (req, res) => {
  try {
    const auth = await authorizeDevice(req.query.SN, extractDeviceToken(req));
    if (!auth.ok) {
      res.status(auth.status).type('text/plain').send(auth.message);
      return;
    }

    await recordAdmsHeartbeat(auth.device.id, extractClientIp(req));

    const payload = [
      `GET OPTION FROM: ${auth.device.serialNumber}`,
      'Stamp=0',
      'OpStamp=0',
      'PhotoStamp=0',
      'ErrorDelay=30',
      'Delay=10',
      'TransTimes=00:00;14:05',
      'TransInterval=1',
      'TransFlag=1111000000',
      'Realtime=1',
      'Encrypt=0',
      'ServerVer=2.4.1',
    ].join('\n');

    res.status(200).type('text/plain').send(payload);
  } catch (error) {
    console.error('[/iclock/cdata GET] Failed:', error);
    res.status(500).type('text/plain').send('ERROR');
  }
});

// Receive real-time attendance logs (ATTLOG) pushed from X105
app.post('/iclock/cdata', admsTextParser, async (req, res) => {
  try {
    const auth = await authorizeDevice(req.query.SN, extractDeviceToken(req));
    if (!auth.ok) {
      res.status(auth.status).type('text/plain').send(auth.message);
      return;
    }

    const table = typeof req.query.table === 'string' ? req.query.table.toUpperCase() : 'ATTLOG';
    if (table !== 'ATTLOG') {
      await recordAdmsHeartbeat(auth.device.id, extractClientIp(req));
      res.status(200).type('text/plain').send('OK');
      return;
    }

    const rawBody = typeof req.body === 'string' ? req.body : '';
    const punches = parseAdmsAttlogBody(rawBody);
    const result = await ingestAdmsPunches(auth.device, extractClientIp(req), punches);

    res.status(200).type('text/plain').send(`OK: ${result.received}`);
  } catch (error) {
    console.error('[/iclock/cdata POST] Failed:', error);
    res.status(500).type('text/plain').send('ERROR');
  }
});

// Periodic heartbeat polling from X105
app.get('/iclock/getrequest', async (req, res) => {
  try {
    const auth = await authorizeDevice(req.query.SN, extractDeviceToken(req));
    if (!auth.ok) {
      res.status(auth.status).type('text/plain').send(auth.message);
      return;
    }
    await recordAdmsHeartbeat(auth.device.id, extractClientIp(req));
    res.status(200).type('text/plain').send('OK');
  } catch (error) {
    console.error('[/iclock/getrequest GET] Failed:', error);
    res.status(500).type('text/plain').send('ERROR');
  }
});

// Device command acknowledgment
app.post('/iclock/devicecmd', admsTextParser, async (req, res) => {
  try {
    const auth = await authorizeDevice(req.query.SN, extractDeviceToken(req));
    if (!auth.ok) {
      res.status(auth.status).type('text/plain').send(auth.message);
      return;
    }
    await recordAdmsHeartbeat(auth.device.id, extractClientIp(req));
    res.status(200).type('text/plain').send('OK');
  } catch (error) {
    console.error('[/iclock/devicecmd POST] Failed:', error);
    res.status(500).type('text/plain').send('ERROR');
  }
});

// =========================================================================
// Authenticated Admin Endpoints for Managing Cloud Fingerprint Devices
// =========================================================================
app.get('/api/fingerprint/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const status = await getFingerprintStatusForAdmin(uid);
    res.json(status);
  } catch (error: unknown) {
    console.error('[/api/fingerprint/status GET] Failed:', error);
    const message = error instanceof Error ? error.message : 'Gagal memuat status mesin fingerprint.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/fingerprint/devices', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const body = req.body as {
      serialNumber?: unknown;
      name?: unknown;
      location?: unknown;
      token?: unknown;
    };
    const device = await registerFingerprintDevice(uid, {
      serialNumber: typeof body.serialNumber === 'string' ? body.serialNumber : '',
      name: typeof body.name === 'string' ? body.name : '',
      location: typeof body.location === 'string' ? body.location : '',
      token: typeof body.token === 'string' ? body.token : undefined,
    });
    res.status(201).json({
      device: {
        id: device.id,
        serialNumber: device.serialNumber,
        name: device.name,
        location: device.location,
        active: device.active,
        hasToken: Boolean(device.tokenHash),
        lastSeenAt: device.lastSeenAt ? device.lastSeenAt.toISOString() : null,
        lastIp: device.lastIp ?? null,
        lastPushCount: device.lastPushCount,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan mesin fingerprint.';
    res.status(400).json({ error: message });
  }
});

app.patch('/api/fingerprint/devices/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const deviceId = Number(req.params.id);
    if (!Number.isInteger(deviceId) || deviceId <= 0) {
      res.status(400).json({ error: 'ID mesin tidak valid.' });
      return;
    }
    const active = Boolean((req.body as { active?: unknown })?.active);
    const updated = await updateFingerprintDeviceActive(uid, deviceId, active);
    if (!updated) {
      res.status(404).json({ error: 'Mesin tidak ditemukan.' });
      return;
    }
    res.json({ ok: true, active: updated.active });
  } catch (error: unknown) {
    console.error('[/api/fingerprint/devices PATCH] Failed:', error);
    res.status(500).json({ error: 'Gagal mengubah status mesin.' });
  }
});

app.delete('/api/fingerprint/devices/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const deviceId = Number(req.params.id);
    if (!Number.isInteger(deviceId) || deviceId <= 0) {
      res.status(400).json({ error: 'ID mesin tidak valid.' });
      return;
    }
    const ok = await deleteFingerprintDevice(uid, deviceId);
    if (!ok) {
      res.status(404).json({ error: 'Mesin tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (error: unknown) {
    console.error('[/api/fingerprint/devices DELETE] Failed:', error);
    res.status(500).json({ error: 'Gagal menghapus mesin.' });
  }
});

app.post('/api/fingerprint/resync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const result = await resyncWorkspaceFingerprintLogs(uid);
    const status = await getFingerprintStatusForAdmin(uid);
    res.json({ ...result, ...status });
  } catch (error: unknown) {
    console.error('[/api/fingerprint/resync POST] Failed:', error);
    res.status(500).json({ error: 'Gagal menyinkronkan ulang log fingerprint.' });
  }
});

app.post('/api/fingerprint/test-punch', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const body = req.body as {
      serialNumber?: unknown;
      pin?: unknown;
      punchTime?: unknown;
    };
    const result = await simulateTestPunchForAdmin(uid, {
      serialNumber: typeof body.serialNumber === 'string' ? body.serialNumber : '',
      pin: typeof body.pin === 'string' ? body.pin : '',
      punchTime: typeof body.punchTime === 'string' ? body.punchTime : '',
    });
    const status = await getFingerprintStatusForAdmin(uid);
    res.json({ result, ...status });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengirim tes scan.';
    res.status(400).json({ error: message });
  }
});

app.get('/api/hris/state', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const displayName = typeof req.user!.name === 'string' ? req.user!.name : '';
    await getOrCreateUser(uid, email, displayName);
    const state = await loadWorkspaceState(uid);
    res.json({ state });
  } catch (error: unknown) {
    console.error('[/api/hris/state GET] Failed:', error);
    const message = error instanceof Error ? error.message : 'Failed to load data.';
    res.status(500).json({ error: message });
  }
});

app.put('/api/hris/state', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const displayName = typeof req.user!.name === 'string' ? req.user!.name : '';
    const incoming = (req.body as { state?: unknown })?.state;

    if (
      !incoming ||
      typeof incoming !== 'object' ||
      !Array.isArray((incoming as HrisState).employees) ||
      !Array.isArray((incoming as HrisState).attendance) ||
      !Array.isArray((incoming as HrisState).kasbon) ||
      !(incoming as HrisState).settings
    ) {
      res.status(400).json({ error: 'Format data HRIS tidak valid.' });
      return;
    }

    await saveWorkspaceState(uid, email, incoming as HrisState, displayName);
    res.json({ ok: true });
  } catch (error: unknown) {
    console.error('[/api/hris/state PUT] Failed:', error);
    const message = error instanceof Error ? error.message : 'Failed to save data.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/assistant', async (req, res) => {
  try {
    const body = req.body as {
      messages?: unknown;
      context?: {
        companyName?: unknown;
        userRole?: unknown;
        activeView?: unknown;
      };
    };

    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
      return;
    }

    const sanitizedMessages: AssistantMessage[] = [];
    for (const item of body.messages.slice(-12)) {
      if (
        item &&
        typeof item === 'object' &&
        'role' in item &&
        'content' in item &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.content === 'string' &&
        item.content.trim().length > 0
      ) {
        sanitizedMessages.push({
          role: item.role,
          content: item.content.trim().slice(0, 1500),
        });
      }
    }

    if (
      sanitizedMessages.length === 0 ||
      sanitizedMessages[sanitizedMessages.length - 1].role !== 'user'
    ) {
      res.status(400).json({ error: 'Format pertanyaan tidak valid.' });
      return;
    }

    const context = {
      companyName:
        typeof body.context?.companyName === 'string'
          ? body.context.companyName.slice(0, 120)
          : undefined,
      userRole:
        typeof body.context?.userRole === 'string'
          ? body.context.userRole.slice(0, 40)
          : undefined,
      activeView:
        typeof body.context?.activeView === 'string'
          ? body.context.activeView.slice(0, 100)
          : undefined,
    };

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'Layanan Asisten AI belum aktif karena kunci API belum tersedia di Settings > Secrets.',
      });
      return;
    }

    let streamStarted = false;
    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const startStreamHeaders = () => {
      if (streamStarted || res.headersSent) return;
      streamStarted = true;
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
    };

    try {
      await streamAppAssistant(sanitizedMessages, context, (delta) => {
        if (clientClosed) return;
        startStreamHeaders();
        res.write(`data: ${JSON.stringify({ delta })}\n\n`);
      });

      if (!clientClosed) {
        startStreamHeaders();
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      const lower = rawMsg.toLowerCase();

      let status = 500;
      let friendly = 'Maaf, Asisten AI sedang mengalami kendala. Silakan coba beberapa saat lagi.';

      if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
        status = 403;
        friendly = 'Akses Asisten AI ditolak. Silakan periksa kunci API di panel Settings > Secrets.';
      } else if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
        status = 429;
        friendly = 'Batas penggunaan Asisten AI sedang penuh. Silakan tunggu sebentar lalu coba lagi.';
      }

      console.error('[/api/assistant] Error:', rawMsg);

      if (clientClosed) return;
      if (!streamStarted && !res.headersSent) {
        res.status(status).json({ error: friendly });
      } else {
        res.write(`data: ${JSON.stringify({ error: friendly })}\n\n`);
        res.end();
      }
    }
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    console.error('[/api/assistant] Unexpected error:', rawMsg);
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Maaf, Asisten AI sedang mengalami kendala. Silakan coba beberapa saat lagi.',
      });
    }
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/iclock/')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`HRIS & Payroll Pro server listening on http://localhost:${port}`);
  });
}

startServer();
