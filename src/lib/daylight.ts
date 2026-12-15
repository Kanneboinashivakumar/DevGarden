/** 0 = full day, 1 = full night, from the viewer's local clock. Dawn 05:30–07:00, dusk 18:00–19:30. */
export function nightFromTime(d: Date): number {
  const m = d.getHours() * 60 + d.getMinutes();
  const ramp = (from: number, to: number) => Math.min(1, Math.max(0, (m - from) / (to - from)));
  if (m < 330) return 1;
  if (m < 420) return 1 - ramp(330, 420);
  if (m < 1080) return 0;
  if (m < 1170) return ramp(1080, 1170);
  return 1;
}
