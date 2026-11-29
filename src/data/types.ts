export type Client = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
  createdAt: string;
};

export type ClientInput = Omit<Client, 'id' | 'createdAt'>;

export type Vehicle = {
  id: string;
  clientId: string | null;
  year: number | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  vin: string | null;
  nickname: string | null;
  mileage: number | null;
  createdAt: string;
};

export type VehicleInput = Omit<Vehicle, 'id' | 'createdAt'>;

export type VehicleWithClient = Vehicle & { client: Client | null };

export type JobPart = {
  id: string;
  jobId: string;
  name: string;
  partNumber: string | null;
  cost: number | null;
  quantity: number | null;
};

export type JobPartInput = Omit<JobPart, 'id' | 'jobId'>;

export type JobPhoto = {
  id: string;
  jobId: string;
  filePath: string;
  caption: string | null;
  takenAt: string;
};

export type Job = {
  id: string;
  vehicleId: string;
  date: string;
  serviceTags: string[];
  odometer: number | null;
  laborHours: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type JobInput = {
  vehicleId: string;
  date: string;
  serviceTags: string[];
  odometer: number | null;
  laborHours: number | null;
  notes: string | null;
  parts: JobPartInput[];
};

export type JobWithDetails = Job & {
  parts: JobPart[];
  photos: JobPhoto[];
  vehicle: Vehicle | null;
};

export type VehicleTotals = {
  partsCost: number;
  laborHours: number;
  jobCount: number;
};

export const SUGGESTED_SERVICE_TAGS = [
  'oil change',
  'brake job',
  'diagnostic',
  'tune',
  'inspection',
  'tire rotation',
  'suspension',
  'engine repair',
] as const;
