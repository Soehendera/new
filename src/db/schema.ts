import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const hrisWorkspaces = pgTable('hris_workspaces', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid')
    .notNull()
    .unique()
    .references(() => users.uid, { onDelete: 'cascade' }),
  companyName: text('company_name').notNull(),
  settings: jsonb('settings').notNull(),
  cateringOffDates: jsonb('catering_off_dates').notNull().default([]),
  financeApprovals: jsonb('finance_approvals').notNull().default({}),
  taxReports: jsonb('tax_reports').notNull().default({}),
  lockedPeriods: jsonb('locked_periods').notNull().default({}),
  customPeriods: jsonb('custom_periods').notNull().default([]),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const employees = pgTable(
  'employees',
  {
    id: serial('id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => hrisWorkspaces.id, { onDelete: 'cascade' }),
    employeeKey: text('employee_key').notNull(),
    nikKaryawan: text('nik_karyawan').notNull(),
    name: text('name').notNull(),
    department: text('department').notNull().default(''),
    position: text('position').notNull().default(''),
    dailyWage: integer('daily_wage').notNull().default(0),
    active: boolean('active').notNull().default(true),
    data: jsonb('data').notNull(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('employees_workspace_key_idx').on(table.workspaceId, table.employeeKey),
  ],
);

export const attendanceRecords = pgTable(
  'attendance_records',
  {
    id: serial('id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => hrisWorkspaces.id, { onDelete: 'cascade' }),
    recordKey: text('record_key').notNull(),
    employeeKey: text('employee_key').notNull(),
    date: text('date').notNull(),
    status: text('status').notNull(),
    clockIn: text('clock_in'),
    clockOut: text('clock_out'),
    overtimeHours: doublePrecision('overtime_hours').notNull().default(0),
    overtimeStatus: text('overtime_status'),
    mealApproved: boolean('meal_approved').notNull().default(false),
    data: jsonb('data').notNull(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('attendance_workspace_key_idx').on(table.workspaceId, table.recordKey),
  ],
);

export const kasbonRequests = pgTable(
  'kasbon_requests',
  {
    id: serial('id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => hrisWorkspaces.id, { onDelete: 'cascade' }),
    kasbonKey: text('kasbon_key').notNull(),
    employeeKey: text('employee_key').notNull(),
    period: text('period').notNull(),
    amount: integer('amount').notNull(),
    status: text('status').notNull(),
    data: jsonb('data').notNull(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('kasbon_workspace_key_idx').on(table.workspaceId, table.kasbonKey),
  ],
);

export const leaveRequests = pgTable(
  'leave_requests',
  {
    id: serial('id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => hrisWorkspaces.id, { onDelete: 'cascade' }),
    leaveKey: text('leave_key').notNull(),
    employeeKey: text('employee_key').notNull(),
    type: text('type').notNull(),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    status: text('status').notNull(),
    data: jsonb('data').notNull(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('leave_workspace_key_idx').on(table.workspaceId, table.leaveKey),
  ],
);

export const attendanceComplaints = pgTable(
  'attendance_complaints',
  {
    id: serial('id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => hrisWorkspaces.id, { onDelete: 'cascade' }),
    complaintKey: text('complaint_key').notNull(),
    employeeKey: text('employee_key').notNull(),
    date: text('date').notNull(),
    category: text('category').notNull(),
    status: text('status').notNull(),
    data: jsonb('data').notNull(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('complaints_workspace_key_idx').on(table.workspaceId, table.complaintKey),
  ],
);

export const fingerprintDevices = pgTable('fingerprint_devices', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .notNull()
    .references(() => hrisWorkspaces.id, { onDelete: 'cascade' }),
  serialNumber: text('serial_number').notNull().unique(),
  name: text('name').notNull(),
  location: text('location').notNull().default(''),
  active: boolean('active').notNull().default(true),
  tokenHash: text('token_hash'),
  lastSeenAt: timestamp('last_seen_at'),
  lastIp: text('last_ip'),
  lastPushCount: integer('last_push_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const fingerprintLogs = pgTable(
  'fingerprint_logs',
  {
    id: serial('id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => hrisWorkspaces.id, { onDelete: 'cascade' }),
    deviceId: integer('device_id')
      .notNull()
      .references(() => fingerprintDevices.id, { onDelete: 'cascade' }),
    serialNumber: text('serial_number').notNull(),
    pin: text('pin').notNull(),
    employeeKey: text('employee_key'),
    employeeName: text('employee_name'),
    punchTime: text('punch_time').notNull(),
    punchDate: text('punch_date').notNull(),
    verifyMode: text('verify_mode').notNull().default('0'),
    statusCode: text('status_code').notNull().default('0'),
    syncedToAttendance: boolean('synced_to_attendance').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('fingerprint_logs_device_pin_time_idx').on(
      table.deviceId,
      table.pin,
      table.punchTime,
    ),
  ],
);

export const usersRelations = relations(users, ({ one }) => ({
  workspace: one(hrisWorkspaces, {
    fields: [users.uid],
    references: [hrisWorkspaces.ownerUid],
  }),
}));

export const hrisWorkspacesRelations = relations(hrisWorkspaces, ({ many }) => ({
  employees: many(employees),
  attendanceRecords: many(attendanceRecords),
  kasbonRequests: many(kasbonRequests),
  leaveRequests: many(leaveRequests),
  attendanceComplaints: many(attendanceComplaints),
  fingerprintDevices: many(fingerprintDevices),
  fingerprintLogs: many(fingerprintLogs),
}));

