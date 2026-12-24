import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/api/axios";
import { getWorkoutPlans } from "@/api/workout-plan.api";
import ErrorState from "@/components/common/ErrorState";
import TableLoading from "@/components/common/TableLoading";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getApiErrorMessage } from "@/lib/format";
import { shiftDay, vietnamToday } from "@/lib/vietnam-time";

type Exercise = { exerciseId: string; name: string; sets: number; volume: number; bestWeight: number | null; estimated1rm: number | null };
type Period = { from: string; to: string; planId: string | null; completedSessions: number; trainingDays: number; workingSets: number; volume: number; plannedSessions: number | null; adherence: number | null; exercises: Exercise[] };
type Comparison = { first: Period; second: Period; disclaimer: string };
type Filters = { firstFrom: string; firstTo: string; secondFrom: string; secondTo: string; firstPlan: string; secondPlan: string };

const PRESETS = [[7, "1 tuần"], [28, "4 tuần"], [84, "12 tuần"]] as const;
const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1, signDisplay: "exceptZero" });
const shortDate = (date: string) => date.split("-").reverse().join("/");
const selectClass = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm";

/** The last N days against the N days before them. */
function lastDays(days: number, today = vietnamToday()): Filters {
  return { firstFrom: shiftDay(today, 1 - 2 * days), firstTo: shiftDay(today, -days), secondFrom: shiftDay(today, 1 - days), secondTo: today, firstPlan: "", secondPlan: "" };
}

export default function TrainingComparisonPage() {
  const [filters, setFilters] = useState(() => lastDays(28));
  const [draft, setDraft] = useState(filters);
  const plans = useQuery({ queryKey: ["workout-plans"], queryFn: getWorkoutPlans });
  const query = useQuery({
    queryKey: ["training-comparison", filters],
    queryFn: async () => (await api.get<Comparison>("/workouts/comparison", { params: filters })).data,
    placeholderData: (previous) => previous,
  });
  const apply = (next: Filters) => { setDraft(next); setFilters(next); };
  const same = (a: Filters, b: Filters) => JSON.stringify(a) === JSON.stringify(b);

  return (
    <div className="min-w-0 space-y-5">
      <PageHeader title="So sánh tập luyện" />
      <Card>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="So sánh nhanh với kỳ liền trước">
            {PRESETS.map(([days, label]) => {
              const preset = lastDays(days);
              const selected = same(filters, preset);
              return <button key={days} type="button" aria-pressed={selected} onClick={() => apply(preset)}
                className={`min-h-10 rounded-full border px-3.5 text-xs font-semibold ${selected ? "border-emerald-700 bg-emerald-700 text-white" : "bg-background text-muted-foreground"}`}>{label} gần nhất</button>;
            })}
          </div>
          <details>
            <summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold">Chọn ngày hoặc giáo án</summary>
            <form className="mt-2 grid gap-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); setFilters({ ...draft }); }}>
              {(["first", "second"] as const).map((side) => (
                <fieldset key={side} className="space-y-3">
                  <legend className="text-sm font-semibold">{side === "first" ? "Kỳ trước" : "Kỳ này"}</legend>
                  <div className="grid grid-cols-2 gap-3">
                    {(["From", "To"] as const).map((suffix) => {
                      const key = `${side}${suffix}` as const;
                      return <div key={key} className="space-y-1.5"><Label htmlFor={key}>{suffix === "From" ? "Từ ngày" : "Đến ngày"}</Label><Input id={key} required type="date" value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} /></div>;
                    })}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`${side}Plan`}>Giáo án</Label>
                    <select id={`${side}Plan`} className={selectClass} value={draft[`${side}Plan`]} onChange={(event) => setDraft({ ...draft, [`${side}Plan`]: event.target.value })}>
                      <option value="">Tất cả buổi thực tế</option>
                      {(plans.data ?? []).map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
                    </select>
                  </div>
                </fieldset>
              ))}
              <Button type="submit" className="sm:col-span-2" disabled={query.isFetching}>{query.isFetching ? "Đang so sánh…" : "So sánh"}</Button>
            </form>
          </details>
        </CardContent>
      </Card>

      {query.isLoading ? <TableLoading rows={5} rowClassName="h-14 rounded-xl" label="Đang so sánh" />
        : query.error ? <ErrorState title="Không tải được so sánh" message={getApiErrorMessage(query.error, "Vui lòng thử lại.")} onRetry={() => void query.refetch()} retrying={query.isFetching} />
        : query.data && <Result data={query.data} />}
    </div>
  );
}

function Result({ data: { first, second, disclaimer } }: { data: Comparison }) {
  // Without a session on both sides there is nothing to compare, only figures to show.
  const comparable = first.completedSessions > 0 && second.completedSessions > 0;
  const figures: Array<[string, number | null, number | null, string]> = [
    ["Buổi tập", first.completedSessions, second.completedSessions, ""],
    ["Ngày tập", first.trainingDays, second.trainingDays, ""],
    ["Hiệp chính", first.workingSets, second.workingSets, ""],
    ["Tổng tải", first.volume, second.volume, "kg"],
    ...(first.adherence != null || second.adherence != null ? [["Theo lịch", first.adherence, second.adherence, "%"] as [string, number | null, number | null, string]] : []),
  ];
  const before = new Map(first.exercises.map((item) => [item.exerciseId, item]));
  const after = new Map(second.exercises.map((item) => [item.exerciseId, item]));
  const exercises = [...second.exercises, ...first.exercises.filter((item) => !after.has(item.exerciseId))];

  return (
    <>
      <p className="text-sm text-muted-foreground">
        Kỳ trước {shortDate(first.from)} – {shortDate(first.to)}, kỳ này {shortDate(second.from)} – {shortDate(second.to)}.
      </p>
      {!comparable && <p className="rounded-xl bg-amber-50 p-3 text-sm">{first.completedSessions === 0 && second.completedSessions === 0 ? "Cả hai kỳ chưa có buổi tập hoàn thành." : `${first.completedSessions === 0 ? "Kỳ trước" : "Kỳ này"} chưa có buổi tập hoàn thành nên chưa so sánh được.`}</p>}
      <div className={`grid grid-cols-2 gap-3 ${figures.length > 4 ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
        {figures.map(([label, previous, current, unit]) => (
          <div key={label} className="rounded-2xl border bg-card p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-xl font-bold">{current == null ? "–" : number.format(current)}{current != null && unit && <span className="ml-1 text-sm font-normal text-muted-foreground">{unit}</span>}</p>
            {comparable && previous != null && current != null && <p className="mt-0.5 text-xs text-muted-foreground">{change(previous, current)} so với {number.format(previous)}</p>}
          </div>
        ))}
      </div>
      {exercises.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Từng bài tập</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y">
              {exercises.map(({ exerciseId, name }) => <ExerciseRow key={exerciseId} name={name} before={before.get(exerciseId)} after={after.get(exerciseId)} />)}
            </ul>
          </CardContent>
        </Card>
      )}
      <p className="text-xs text-muted-foreground">{disclaimer}</p>
    </>
  );
}

function ExerciseRow({ name, before, after }: { name: string; before?: Exercise; after?: Exercise }) {
  const rows: Array<[string, number | null | undefined, number | null | undefined, string]> = [
    ["Tạ cao nhất", before?.bestWeight, after?.bestWeight, "kg"],
    ["Ước tính 1RM", before?.estimated1rm, after?.estimated1rm, "kg"],
    ["Hiệp", before?.sets, after?.sets, ""],
    ["Tổng tải", before?.volume, after?.volume, "kg"],
  ];
  return (
    <li className="grid gap-2 py-3 lg:grid-cols-[14rem_1fr] lg:items-center">
      <div><h3 className="font-semibold break-words">{name}</h3>{!before ? <p className="text-xs text-muted-foreground">Mới tập kỳ này</p> : !after && <p className="text-xs text-muted-foreground">Kỳ này không tập, số của kỳ trước</p>}</div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
        {rows.map(([label, previous, current, unit]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd><span className="font-medium">{(current ?? previous) == null ? "–" : `${number.format((current ?? previous)!)}${unit && ` ${unit}`}`}</span>
              {previous != null && current != null && <span className="ml-1.5 text-xs text-muted-foreground">{change(previous, current)}</span>}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

function change(previous: number, current: number) {
  const difference = Math.round((current - previous) * 10) / 10;
  return difference === 0 ? "không đổi" : signed.format(difference);
}
