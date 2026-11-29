import * as Crypto from 'expo-crypto';
import { eq, desc } from 'drizzle-orm';

import { db } from '@/db/client';
import { clients, vehicles, jobs, jobParts, jobPhotos } from '@/db/schema';
import { deletePhotoFile } from './photos';
import type {
  Client,
  ClientInput,
  Vehicle,
  VehicleInput,
  VehicleWithClient,
  Job,
  JobInput,
  JobWithDetails,
  JobPart,
  JobPhoto,
  VehicleTotals,
} from './types';

function nowIso() {
  return new Date().toISOString();
}

function toClient(row: typeof clients.$inferSelect): Client {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    notes: row.notes,
    createdAt: row.createdAt,
  };
}

function toVehicle(row: typeof vehicles.$inferSelect): Vehicle {
  return {
    id: row.id,
    clientId: row.clientId,
    year: row.year,
    make: row.make,
    model: row.model,
    trim: row.trim,
    vin: row.vin,
    nickname: row.nickname,
    mileage: row.mileage,
    createdAt: row.createdAt,
  };
}

function toJob(row: typeof jobs.$inferSelect): Job {
  return {
    id: row.id,
    vehicleId: row.vehicleId,
    date: row.date,
    serviceTags: JSON.parse(row.serviceTags) as string[],
    odometer: row.odometer,
    laborHours: row.laborHours,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toJobPart(row: typeof jobParts.$inferSelect): JobPart {
  return {
    id: row.id,
    jobId: row.jobId,
    name: row.name,
    partNumber: row.partNumber,
    cost: row.cost,
    quantity: row.quantity,
  };
}

function toJobPhoto(row: typeof jobPhotos.$inferSelect): JobPhoto {
  return {
    id: row.id,
    jobId: row.jobId,
    filePath: row.filePath,
    caption: row.caption,
    takenAt: row.takenAt,
  };
}

// ---------- clients ----------

export async function listClients(): Promise<Client[]> {
  const rows = await db.select().from(clients).orderBy(clients.name);
  return rows.map(toClient);
}

export async function getClient(id: string): Promise<Client | null> {
  const rows = await db.select().from(clients).where(eq(clients.id, id));
  return rows[0] ? toClient(rows[0]) : null;
}

export async function createClient(input: ClientInput): Promise<Client> {
  const row = { id: Crypto.randomUUID(), createdAt: nowIso(), ...input };
  await db.insert(clients).values(row);
  return toClient(row as typeof clients.$inferSelect);
}

export async function updateClient(id: string, input: ClientInput): Promise<void> {
  await db.update(clients).set(input).where(eq(clients.id, id));
}

export async function deleteClient(id: string): Promise<void> {
  await db.delete(clients).where(eq(clients.id, id));
}

// ---------- vehicles ----------

export async function listVehicles(): Promise<VehicleWithClient[]> {
  const vehicleRows = await db.select().from(vehicles);
  const clientRows = await db.select().from(clients);
  const clientById = new Map(clientRows.map((c) => [c.id, toClient(c)]));
  return vehicleRows.map((v) => ({
    ...toVehicle(v),
    client: v.clientId ? clientById.get(v.clientId) ?? null : null,
  }));
}

export async function listVehiclesByClient(clientId: string): Promise<Vehicle[]> {
  const rows = await db.select().from(vehicles).where(eq(vehicles.clientId, clientId));
  return rows.map(toVehicle);
}

export async function getVehicle(id: string): Promise<Vehicle | null> {
  const rows = await db.select().from(vehicles).where(eq(vehicles.id, id));
  return rows[0] ? toVehicle(rows[0]) : null;
}

export async function createVehicle(input: VehicleInput): Promise<Vehicle> {
  const row = { id: Crypto.randomUUID(), createdAt: nowIso(), ...input };
  await db.insert(vehicles).values(row);
  return toVehicle(row as typeof vehicles.$inferSelect);
}

export async function updateVehicle(id: string, input: VehicleInput): Promise<void> {
  await db.update(vehicles).set(input).where(eq(vehicles.id, id));
}

export async function deleteVehicle(id: string): Promise<void> {
  const vehicleJobs = await db.select().from(jobs).where(eq(jobs.vehicleId, id));
  for (const job of vehicleJobs) {
    await deleteJob(job.id);
  }
  await db.delete(vehicles).where(eq(vehicles.id, id));
}

export async function getVehicleTotals(vehicleId: string): Promise<VehicleTotals> {
  const vehicleJobs = await db.select().from(jobs).where(eq(jobs.vehicleId, vehicleId));
  let partsCost = 0;
  let laborHours = 0;
  for (const job of vehicleJobs) {
    laborHours += job.laborHours ?? 0;
    const parts = await db.select().from(jobParts).where(eq(jobParts.jobId, job.id));
    for (const part of parts) {
      partsCost += (part.cost ?? 0) * (part.quantity ?? 1);
    }
  }
  return { partsCost, laborHours, jobCount: vehicleJobs.length };
}

// ---------- jobs ----------

async function attachDetails(row: typeof jobs.$inferSelect): Promise<JobWithDetails> {
  const parts = await db.select().from(jobParts).where(eq(jobParts.jobId, row.id));
  const photos = await db.select().from(jobPhotos).where(eq(jobPhotos.jobId, row.id));
  const vehicleRows = await db.select().from(vehicles).where(eq(vehicles.id, row.vehicleId));
  return {
    ...toJob(row),
    parts: parts.map(toJobPart),
    photos: photos.map(toJobPhoto),
    vehicle: vehicleRows[0] ? toVehicle(vehicleRows[0]) : null,
  };
}

export async function listRecentJobs(limit = 50): Promise<JobWithDetails[]> {
  const rows = await db.select().from(jobs).orderBy(desc(jobs.date)).limit(limit);
  return Promise.all(rows.map(attachDetails));
}

export async function listJobsByVehicle(vehicleId: string): Promise<JobWithDetails[]> {
  const rows = await db
    .select()
    .from(jobs)
    .where(eq(jobs.vehicleId, vehicleId))
    .orderBy(desc(jobs.date));
  return Promise.all(rows.map(attachDetails));
}

export async function getJob(id: string): Promise<JobWithDetails | null> {
  const rows = await db.select().from(jobs).where(eq(jobs.id, id));
  if (!rows[0]) return null;
  return attachDetails(rows[0]);
}

export async function createJob(input: JobInput): Promise<string> {
  const id = Crypto.randomUUID();
  const timestamp = nowIso();
  await db.insert(jobs).values({
    id,
    vehicleId: input.vehicleId,
    date: input.date,
    serviceTags: JSON.stringify(input.serviceTags),
    odometer: input.odometer,
    laborHours: input.laborHours,
    notes: input.notes,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await replaceJobParts(id, input.parts);
  return id;
}

export async function updateJob(id: string, input: JobInput): Promise<void> {
  await db
    .update(jobs)
    .set({
      vehicleId: input.vehicleId,
      date: input.date,
      serviceTags: JSON.stringify(input.serviceTags),
      odometer: input.odometer,
      laborHours: input.laborHours,
      notes: input.notes,
      updatedAt: nowIso(),
    })
    .where(eq(jobs.id, id));
  await replaceJobParts(id, input.parts);
}

async function replaceJobParts(jobId: string, parts: JobInput['parts']): Promise<void> {
  await db.delete(jobParts).where(eq(jobParts.jobId, jobId));
  for (const part of parts) {
    await db.insert(jobParts).values({
      id: Crypto.randomUUID(),
      jobId,
      name: part.name,
      partNumber: part.partNumber,
      cost: part.cost,
      quantity: part.quantity,
    });
  }
}

export async function deleteJob(id: string): Promise<void> {
  await db.delete(jobParts).where(eq(jobParts.jobId, id));
  const photos = await db.select().from(jobPhotos).where(eq(jobPhotos.jobId, id));
  for (const photo of photos) {
    await deletePhotoFile(photo.filePath);
  }
  await db.delete(jobPhotos).where(eq(jobPhotos.jobId, id));
  await db.delete(jobs).where(eq(jobs.id, id));
}

// ---------- job photos ----------

export async function addJobPhoto(jobId: string, filePath: string): Promise<JobPhoto> {
  const row = {
    id: Crypto.randomUUID(),
    jobId,
    filePath,
    caption: null as string | null,
    takenAt: nowIso(),
  };
  await db.insert(jobPhotos).values(row);
  return toJobPhoto(row as typeof jobPhotos.$inferSelect);
}

export async function removeJobPhoto(id: string): Promise<void> {
  const rows = await db.select().from(jobPhotos).where(eq(jobPhotos.id, id));
  if (rows[0]) {
    await deletePhotoFile(rows[0].filePath);
  }
  await db.delete(jobPhotos).where(eq(jobPhotos.id, id));
}
