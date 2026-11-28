import type { DeviceType } from '@/lib/types';

export const DEVICES: { type: DeviceType; label: string }[] = [
  { type: 'phone', label: 'Phone' },
  { type: 'laptop', label: 'Laptop' },
  { type: 'tablet', label: 'Tablet' },
  { type: 'desktop', label: 'Desktop' },
  { type: 'headphones', label: 'Headphones' },
  { type: 'console', label: 'Game console' },
  { type: 'other', label: 'Something else' },
];

export function deviceLabel(type: string | undefined) {
  return DEVICES.find((d) => d.type === type)?.label ?? 'Device';
}

export function isDeviceType(value: unknown): value is DeviceType {
  return DEVICES.some((d) => d.type === value);
}
