export function dateInput(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : '';
}

export function editValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object' && 'toString' in value) return value.toString();
  return String(value);
}
