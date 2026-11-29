import { sqliteTable, text, real, integer } from 'drizzle-orm/sqlite-core';

export const clients = sqliteTable('clients', {
  id: text('id').primaryKey(),
  name: text('name'),
  phone: text('phone'),
  email: text('email'),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
});

export const vehicles = sqliteTable('vehicles', {
  id: text('id').primaryKey(),
  clientId: text('client_id').references(() => clients.id),
  year: integer('year'),
  make: text('make'),
  model: text('model'),
  trim: text('trim'),
  vin: text('vin'),
  nickname: text('nickname'),
  mileage: integer('mileage'),
  createdAt: text('created_at').notNull(),
});

export const jobs = sqliteTable('jobs', {
  id: text('id').primaryKey(),
  vehicleId: text('vehicle_id')
    .notNull()
    .references(() => vehicles.id),
  date: text('date').notNull(),
  serviceTags: text('service_tags').notNull(),
  odometer: integer('odometer'),
  laborHours: real('labor_hours'),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const jobParts = sqliteTable('job_parts', {
  id: text('id').primaryKey(),
  jobId: text('job_id')
    .notNull()
    .references(() => jobs.id),
  name: text('name').notNull(),
  partNumber: text('part_number'),
  cost: real('cost'),
  quantity: integer('quantity'),
});

export const jobPhotos = sqliteTable('job_photos', {
  id: text('id').primaryKey(),
  jobId: text('job_id')
    .notNull()
    .references(() => jobs.id),
  filePath: text('file_path').notNull(),
  caption: text('caption'),
  takenAt: text('taken_at').notNull(),
});
