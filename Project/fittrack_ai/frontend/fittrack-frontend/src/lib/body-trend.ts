export type BodyMetric = "weight" | "waist" | "chest" | "arm" | "thigh";
export type BodyPoint = { date: string } & Partial<Record<BodyMetric, number | null>>;

export const BODY_METRICS: Array<{ key: BodyMetric; label: string; unit: "kg" | "cm" }> = [
  { key: "weight", label: "Cân nặng", unit: "kg" },
  { key: "waist", label: "Vòng eo", unit: "cm" },
  { key: "chest", label: "Vòng ngực", unit: "cm" },
  { key: "arm", label: "Bắp tay", unit: "cm" },
  { key: "thigh", label: "Vòng đùi", unit: "cm" },
];

const DAY = 86_400_000;
const time = (date: string) => new Date(`${date}T00:00:00`).getTime();

/** Measured values of one metric, oldest first. `days` counts back from the latest measurement of that metric; 0 means everything. */
export function metricSeries(points: BodyPoint[], metric: BodyMetric, days = 0) {
  const all = points
    .flatMap((point) => (point[metric] == null ? [] : [{ at: time(point.date), date: point.date, value: point[metric] }]))
    .sort((a, b) => a.at - b.at);
  const latest = all.at(-1);
  return days && latest ? all.filter((item) => item.at >= latest.at - days * DAY) : all;
}

/** Axis limits around the data, so a change of a few hundred grams stays visible without looking dramatic. */
export function axisRange(values: number[]): [number, number] {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const padding = Math.max(1, (high - low) * 0.15);
  return [Math.max(0, Math.floor(low - padding)), Math.ceil(high + padding)];
}
