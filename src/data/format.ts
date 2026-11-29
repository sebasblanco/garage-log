import type { Vehicle } from './types';

export function vehicleLabel(vehicle: Pick<Vehicle, 'nickname' | 'year' | 'make' | 'model'>): string {
  if (vehicle.nickname) return vehicle.nickname;
  const parts = [vehicle.year, vehicle.make, vehicle.model].filter(Boolean);
  return parts.length ? parts.join(' ') : 'Unnamed vehicle';
}

export function formatCurrency(value: number): string {
  return `$${value.toFixed(2)}`;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatHours(hours: number): string {
  return `${hours % 1 === 0 ? hours.toFixed(0) : hours.toFixed(1)}h`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
