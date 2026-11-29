import { openDatabaseSync } from 'expo-sqlite';
import { drizzle } from 'drizzle-orm/expo-sqlite';

import * as schema from './schema';

const sqlite = openDatabaseSync('garage-log.db');

export const db = drizzle(sqlite, { schema });

// Table creation is done with plain idempotent SQL rather than drizzle-kit
// generated migrations — bundling a migrations folder into an Expo app needs
// extra metro/babel wiring that isn't worth it for a local-only v1. The
// schema above and the SQL below must be kept in sync by hand. Swapping to
// generated migrations later doesn't touch the repository API.
export function initDatabase() {
  sqlite.execSync(`
    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT,
      phone TEXT,
      email TEXT,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY NOT NULL,
      client_id TEXT REFERENCES clients(id),
      year INTEGER,
      make TEXT,
      model TEXT,
      trim TEXT,
      vin TEXT,
      nickname TEXT,
      mileage INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY NOT NULL,
      vehicle_id TEXT NOT NULL REFERENCES vehicles(id),
      date TEXT NOT NULL,
      service_tags TEXT NOT NULL,
      odometer INTEGER,
      labor_hours REAL,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS job_parts (
      id TEXT PRIMARY KEY NOT NULL,
      job_id TEXT NOT NULL REFERENCES jobs(id),
      name TEXT NOT NULL,
      part_number TEXT,
      cost REAL,
      quantity INTEGER
    );

    CREATE TABLE IF NOT EXISTS job_photos (
      id TEXT PRIMARY KEY NOT NULL,
      job_id TEXT NOT NULL REFERENCES jobs(id),
      file_path TEXT NOT NULL,
      caption TEXT,
      taken_at TEXT NOT NULL
    );
  `);
}
