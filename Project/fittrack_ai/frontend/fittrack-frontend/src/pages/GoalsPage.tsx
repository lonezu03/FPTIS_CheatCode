import { useQueries } from "@tanstack/react-query";
import { ArrowRight, Dumbbell, HeartPulse, PiggyBank, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { personalTrackingApi, trackingPath } from "@/api/personaltracking.api";
import { savingsApi } from "@/api/savings.api";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import TableLoading from "@/components/common/TableLoading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { canUseFeature, type FeaturePermission } from "@/lib/feature-access";
import { formatShortDate, getApiErrorMessage } from "@/lib/format";
import { goalFeatures } from "@/lib/navigation";
import { sortGoals, summarizeSavings, summarizeTracking, type GoalState, type GoalSummary } from "@/lib/goal-progress";
import { useAuthStore } from "@/store/auth.store";

type Source = { title: string; to: string; icon: LucideIcon; load: (today: string) => Promise<{ goals: GoalSummary[]; total: number }> };

/** The API caps a page at 50 goals; the section links to the full list when there are more. */
const PAGE_SIZE = 50;

const tracking = (kind: "WORKOUT" | "BODY"): Source["load"] => async (today) => {
  const page = await personalTrackingApi.list(trackingPath("goals", kind), 0, false, PAGE_SIZE);
  return { goals: sortGoals(page.content.map((goal) => summarizeTracking(goal, today))), total: page.totalElements };
};

const sources: Record<(typeof goalFeatures)[number], Source> = {
  fitnessEnabled: { title: "Luyện tập", to: "/training-goals", icon: Dumbbell, load: tracking("WORKOUT") },
  healthEnabled: { title: "Sức khỏe", to: "/personal-goals", icon: HeartPulse, load: tracking("BODY") },
  financeEnabled: {
    title: "Tiết kiệm",
    to: "/finance/savings",
    icon: PiggyBank,
    load: async (today) => {
      const page = await savingsApi.list(0, false, PAGE_SIZE);
      return { goals: sortGoals(page.content.map((goal) => summarizeSavings(goal, today))), total: page.totalElements };
    },
  },
};

/** Query keys start like the source pages' keys, so saving a goal there refreshes this page. */
const queryRoot: Record<FeaturePermission & keyof typeof sources, string> = {
  fitnessEnabled: "personal-tracking",
  healthEnabled: "personal-tracking",
  financeEnabled: "savings-goals",
};

const states: Record<GoalState, { label: string; className: string }> = {
  done: { label: "Đã đạt", className: "bg-emerald-100 text-emerald-800" },
  overdue: { label: "Quá hạn", className: "bg-red-100 text-red-800" },
  soon: { label: "Sắp đến hạn", className: "bg-amber-100 text-amber-900" },
  empty: { label: "Chưa ghi nhận", className: "bg-slate-100 text-slate-700" },
  active: { label: "Đang thực hiện", className: "bg-sky-100 text-sky-800" },
};

const vietnamToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());

/** Read-only overview; goals are created and updated on their own pages. */
export default function GoalsPage() {
  const user = useAuthStore((state) => state.user);
  const today = vietnamToday();
  const enabled = goalFeatures.filter((feature) => canUseFeature(user, feature));
  const results = useQueries({
    queries: enabled.map((feature) => ({
      queryKey: [queryRoot[feature], "summary", feature, today],
      queryFn: () => sources[feature].load(today),
    })),
  });

  const loaded = results.flatMap((result) => result.data?.goals ?? []);
  const count = (...wanted: GoalState[]) => loaded.filter((goal) => wanted.includes(goal.state)).length;
  const metrics = [
    { label: "Đang theo dõi", value: loaded.length - count("done") },
    { label: "Đã đạt", value: count("done") },
    { label: "Sắp đến hạn", value: count("soon") },
    { label: "Quá hạn", value: count("overdue") },
  ];
  const ready = results.length > 0 && results.every((result) => result.isSuccess);

  return (
    <div className="space-y-5 md:space-y-6">
      <PageHeader title="Tổng hợp mục tiêu" description="Tiến độ của mọi mục tiêu đang theo dõi. Thêm, sửa và ghi nhận tại trang của từng nhóm." />

      {enabled.length === 0 && <EmptyState kind="progress" title="Chưa có nhóm mục tiêu nào" description="Tài khoản cần quyền Luyện tập, Sức khỏe hoặc Tài chính để dùng trang này." />}

      {ready && loaded.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="rounded-2xl border bg-card p-4">
              <dt className="text-xs font-medium text-muted-foreground">{metric.label}</dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight">{metric.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {enabled.map((feature, index) => {
        const source = sources[feature];
        const result = results[index];
        const Icon = source.icon;
        return (
          <Card key={feature}>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2"><Icon className="size-4 text-emerald-700" aria-hidden="true" />{source.title}{result.data ? ` (${result.data.total})` : ""}</CardTitle>
              <Button asChild variant="ghost" size="sm"><Link to={source.to} aria-label={`Mở mục tiêu ${source.title.toLowerCase()}`}>Mở trang <ArrowRight className="size-4" /></Link></Button>
            </CardHeader>
            <CardContent>
              {result.isLoading ? (
                <TableLoading rows={2} rowClassName="h-20 rounded-2xl" label={`Đang tải mục tiêu ${source.title.toLowerCase()}`} />
              ) : result.isError ? (
                <ErrorState title="Không tải được mục tiêu" message={getApiErrorMessage(result.error, "Vui lòng thử lại.")} onRetry={() => void result.refetch()} retrying={result.isFetching} />
              ) : !result.data?.goals.length ? (
                <p className="text-sm text-muted-foreground">Chưa có mục tiêu. <Link to={source.to} className="inline-flex min-h-10 items-center font-medium text-emerald-700 underline underline-offset-4">Tạo mục tiêu đầu tiên</Link></p>
              ) : (
                <ul className="grid gap-3 lg:grid-cols-2">
                  {result.data.goals.map((goal) => <GoalItem key={goal.id} goal={goal} />)}
                </ul>
              )}
              {result.data && result.data.total > result.data.goals.length && (
                <p className="mt-3 text-sm text-muted-foreground">Đang hiện {result.data.goals.length}/{result.data.total} mục tiêu. <Link to={source.to} className="inline-flex min-h-10 items-center font-medium text-emerald-700 underline underline-offset-4">Xem tất cả</Link></p>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function GoalItem({ goal }: { goal: GoalSummary }) {
  const state = states[goal.state];
  return (
    <li className="space-y-2.5 rounded-2xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 font-semibold break-words">{goal.title}</h3>
        <Badge className={state.className}>{state.label}</Badge>
      </div>
      <div className="flex items-center gap-3">
        <Progress
          className="h-2 min-w-0 flex-1"
          value={goal.percent ?? 0}
          aria-label={`Tiến độ ${goal.title}`}
          aria-valuenow={goal.percent === null ? undefined : Math.floor(goal.percent)}
          aria-valuetext={goal.percent === null ? "Chưa ghi nhận" : undefined}
        />
        <span className="w-10 text-right text-sm font-semibold tabular-nums">{goal.percent === null ? "—" : `${Math.floor(goal.percent)}%`}</span>
      </div>
      <p className="text-sm text-muted-foreground">
        {goal.detail}
        {goal.targetDate && ` · đích ${formatShortDate(goal.targetDate)}`}
      </p>
    </li>
  );
}
