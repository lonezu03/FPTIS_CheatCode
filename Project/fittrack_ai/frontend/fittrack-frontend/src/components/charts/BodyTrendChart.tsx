import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import EmptyState from "@/components/common/EmptyState";
import { axisRange, BODY_METRICS, metricSeries, type BodyMetric, type BodyPoint } from "@/lib/body-trend";

const RANGES = [[30, "1 tháng"], [90, "3 tháng"], [365, "1 năm"], [0, "Tất cả"]] as const;
const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1, signDisplay: "exceptZero" });
const day = (at: number) => new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" }).format(at);
const fullDay = (at: number) => new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }).format(at);

/** One measurement at a time on one axis: kilograms and centimetres are never drawn against each other. */
export default function BodyTrendChart({ points }: { points: BodyPoint[] }) {
  const available = BODY_METRICS.filter(({ key }) => points.some((point) => point[key] != null));
  const [chosen, setChosen] = useState<BodyMetric>("weight");
  const [days, setDays] = useState<number>(90);
  const metric = available.find(({ key }) => key === chosen) ?? available[0];
  if (!metric) return <EmptyState kind="progress" title="Chưa có dữ liệu cơ thể" description="Thêm chỉ số đầu tiên để xem tiến độ." />;

  const series = metricSeries(points, metric.key, days);
  const first = series[0];
  const last = series[series.length - 1];
  const change = Math.round((last.value - first.value) * 10) / 10;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chỉ số hiển thị">
          {available.map(({ key, label }) => (
            <button key={key} type="button" aria-pressed={key === metric.key} onClick={() => setChosen(key)}
              className={`min-h-10 rounded-full border px-3 text-xs font-semibold transition ${key === metric.key ? "border-emerald-700 bg-emerald-700 text-white" : "bg-background text-muted-foreground hover:border-emerald-300"}`}>
              {label}
            </button>
          ))}
        </div>
        <select aria-label="Khoảng thời gian" value={days} onChange={(event) => setDays(Number(event.target.value))} className="ml-auto h-10 rounded-lg border border-input bg-background px-2 text-sm">
          {RANGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-2xl font-bold">{number.format(last.value)} {metric.unit}</span>
        <span className="text-sm text-muted-foreground">
          {series.length > 1 ? `${change === 0 ? "Không đổi" : `${signed.format(change)} ${metric.unit}`} so với ${fullDay(first.at)}` : `Đo ngày ${fullDay(last.at)}. Đo thêm một lần để thấy thay đổi.`}
        </span>
      </p>

      {series.length > 1 && (
        <div className="h-[220px] md:h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 8, right: 12, left: -12, bottom: 0 }} accessibilityLayer>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="at" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={day} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} minTickGap={28} />
              <YAxis domain={axisRange(series.map((item) => item.value))} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={(value: number) => number.format(value)} tickLine={false} axisLine={false} width={46} />
              <Tooltip labelFormatter={(label) => fullDay(Number(label))} formatter={(value) => [`${number.format(Number(value))} ${metric.unit}`, metric.label]}
                contentStyle={{ border: "1px solid var(--border)", borderRadius: "12px", background: "var(--card)", color: "var(--card-foreground)", fontSize: "12px" }} itemStyle={{ color: "var(--card-foreground)" }} />
              <Line type="linear" dataKey="value" name={metric.label} stroke="#059669" strokeWidth={2} dot={series.length > 40 ? false : { r: 4, fill: "#059669", stroke: "var(--card)", strokeWidth: 2 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
