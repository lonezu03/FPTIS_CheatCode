import { useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type IntakeDay = {
  date: string;
  /** null: the day was not logged completely, so it is left empty instead of drawn as zero. */
  calories: number | null;
  protein: number | null;
  targetCalories?: number;
  targetProtein?: number;
  workoutCount?: number;
};

const METRICS = {
  calories: { label: "Năng lượng", unit: "kcal", target: "targetCalories" },
  protein: { label: "Chất đạm", unit: "g", target: "targetProtein" },
} as const;
type Metric = keyof typeof METRICS;

const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const shortDay = (date: string) => date.slice(5).split("-").reverse().join("/");
const longDay = (date: string) => new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit" }).format(new Date(`${date}T00:00:00`));

/** Energy or protein per day against its target. One measurement at a time, so there is only one axis. */
export default function IntakeChart({ days }: { days: IntakeDay[] }) {
  const [metric, setMetric] = useState<Metric>("calories");
  const { label, unit, target } = METRICS[metric];
  const hasTarget = days.some((day) => (day[target] ?? 0) > 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5" role="group" aria-label="Chỉ số hiển thị">
          {(Object.keys(METRICS) as Metric[]).map((key) => (
            <button key={key} type="button" aria-pressed={key === metric} onClick={() => setMetric(key)}
              className={`min-h-10 rounded-full border px-3 text-xs font-semibold transition ${key === metric ? "border-emerald-700 bg-emerald-700 text-white" : "bg-background text-muted-foreground hover:border-emerald-300"}`}>
              {METRICS[key].label}
            </button>
          ))}
        </div>
        {hasTarget && (
          <p className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-sm bg-emerald-600" />Thực tế</span>
            <span className="flex items-center gap-1.5"><span aria-hidden="true" className="w-4 border-t-2 border-dashed border-muted-foreground" />Mục tiêu</span>
          </p>
        )}
      </div>
      <div className="h-[220px] md:h-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={days} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} accessibilityLayer>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDay} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} minTickGap={16} />
            <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={(value: number) => number.format(value)} tickLine={false} axisLine={false} width={46} />
            <Tooltip
              labelFormatter={(date, items) => {
                const workouts = (items?.[0]?.payload as IntakeDay | undefined)?.workoutCount ?? 0;
                return longDay(String(date)) + (workouts > 0 ? `, ${workouts} buổi tập` : "");
              }}
              formatter={(value, name) => [`${number.format(Number(value))} ${unit}`, name]} cursor={{ fill: "var(--muted)", opacity: 0.65 }}
              contentStyle={{ border: "1px solid var(--border)", borderRadius: "12px", background: "var(--card)", color: "var(--card-foreground)", fontSize: "12px" }} itemStyle={{ color: "var(--card-foreground)" }} />
            <Bar dataKey={metric} name={label} fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={28} />
            {hasTarget && <Line type="step" dataKey={target} name="Mục tiêu" stroke="var(--muted-foreground)" strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={false} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
