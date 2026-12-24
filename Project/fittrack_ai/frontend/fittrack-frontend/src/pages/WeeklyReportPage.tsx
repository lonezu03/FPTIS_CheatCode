import { useState } from "react";
import type { ElementType } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { decideWeeklyCheckIn, getCurrentWeeklyCheckIn, getWeeklyRecommendations, type WeeklyRecommendation } from "../api/recommendation.api";
import { toast } from "sonner";
import { getWeeklyReport, type WeeklyReport } from "../api/report.api";
import { formatDate, toLocalDateInput } from "../lib/format";
import { shiftDay } from "../lib/vietnam-time";

import PageHeader from "../components/PageHeader";
import MacroProgressCard from "../components/MacroProgressCard";
import RecommendationCard from "../components/RecommendationCard";
import EmptyState from "../components/common/EmptyState";
import ErrorState from "../components/common/ErrorState";
import FormField from "../components/common/FormField";
import IntakeChart from "../components/charts/IntakeChart";
import PageLoading from "../components/common/PageLoading";
import { Skeleton } from "@/components/ui/skeleton";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { Beef, CalendarDays, ChevronLeft, ChevronRight, Dumbbell, Flame, Lightbulb, Ruler, Scale, Utensils } from "lucide-react";

const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1, signDisplay: "exceptZero" });

function comparison(value: number, before: number) {
  const change = Math.round((value - before) * 10) / 10;
  return change === 0 ? "Bằng kỳ trước" : `${signed.format(change)} so với kỳ trước`;
}

function getDefaultToDate() {
  return toLocalDateInput();
}

function getDefaultFromDate() {
  const date = new Date();
  date.setDate(date.getDate() - 6);

  return toLocalDateInput(date);
}

export default function WeeklyReportPage() {
  const queryClient = useQueryClient();
  const [fromDate, setFromDate] = useState(getDefaultFromDate());
  const [toDate, setToDate] = useState(getDefaultToDate());

  // A date field is empty while it is being retyped.
  const rangeReady = Boolean(fromDate && toDate) && fromDate <= toDate;

  const reportQuery = useQuery({
    queryKey: ["weekly-report", fromDate, toDate],
    queryFn: () => getWeeklyReport({ fromDate, toDate }),
    enabled: rangeReady,
  });

  // The period of the same length right before, for the comparison under each figure.
  const length = rangeReady ? Math.round((Date.parse(toDate) - Date.parse(fromDate)) / 86_400_000) + 1 : 7;
  const previous = rangeReady ? { fromDate: shiftDay(fromDate, -length), toDate: shiftDay(toDate, -length) } : null;
  const previousQuery = useQuery({
    queryKey: ["weekly-report", previous?.fromDate, previous?.toDate],
    queryFn: () => getWeeklyReport(previous!),
    enabled: Boolean(previous && reportQuery.data),
  });
  const move = (days: number) => { setFromDate(shiftDay(fromDate, days)); setToDate(shiftDay(toDate, days)); };

  const recommendationQuery = useQuery({
    queryKey: ["weekly-recommendations", fromDate, toDate],
    queryFn: () => getWeeklyRecommendations({ fromDate, toDate }),
    enabled: rangeReady,
  });

  const report = reportQuery.data;
  const recommendations = recommendationQuery.data;
  const checkInQuery = useQuery({ queryKey: ["weekly-check-in", "current"], queryFn: getCurrentWeeklyCheckIn });
  const decisionMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "ACCEPT" | "IGNORE" }) => decideWeeklyCheckIn(id, decision),
    onSuccess: async (_, variables) => { toast.success(variables.decision === "ACCEPT" ? "Đã áp dụng mục tiêu tuần mới" : "Đã giữ mục tiêu hiện tại"); await Promise.all([["weekly-check-in"], ["profile"], ["dashboard-today"], ["weekly-report"], ["weekly-recommendations"], ["health-summary"]].map((queryKey) => queryClient.invalidateQueries({ queryKey }))); },
    onError: () => toast.error("Không thể cập nhật quyết định check-in"),
  });

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader
        title="Báo cáo tuần"
      />

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="grid min-w-64 flex-1 grid-cols-2 gap-3 md:max-w-md">
            <FormField label="Từ ngày" htmlFor="report-from"><Input id="report-from" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></FormField>
            <FormField label="Đến ngày" htmlFor="report-to"><Input id="report-to" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} /></FormField>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" aria-label="Kỳ trước" disabled={!rangeReady} onClick={() => move(-length)}><ChevronLeft className="size-4" /></Button>
            <Button variant="outline" size="icon" aria-label="Kỳ sau" disabled={!rangeReady || toDate >= getDefaultToDate()} onClick={() => move(length)}><ChevronRight className="size-4" /></Button>
            <Button variant="outline" onClick={() => { setFromDate(getDefaultFromDate()); setToDate(getDefaultToDate()); }}>7 ngày gần nhất</Button>
          </div>
        </CardContent>
      </Card>

      {checkInQuery.data && <Card className="border-emerald-200 bg-emerald-50/40"><CardHeader><CardTitle>AnCai Coach · Check-in tuần</CardTitle></CardHeader><CardContent className="space-y-4"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><CoachMetric label="Dữ liệu đầy đủ" value={`${checkInQuery.data.completeDays}/7 ngày`} /><CoachMetric label="Độ tin cậy" value={`${Math.round(checkInQuery.data.confidencePercent)}%`} /><CoachMetric label="Thay đổi cân nặng" value={checkInQuery.data.weightChange == null ? "Chưa đủ dữ liệu" : `${signed.format(checkInQuery.data.weightChange)} kg`} /><CoachMetric label="Số ngày tập" value={`${checkInQuery.data.workoutDays} ngày`} /></div><p className="rounded-xl bg-card/80 p-4 text-sm leading-6">{checkInQuery.data.rationale}</p><div className="grid gap-2 sm:grid-cols-2"><div className="rounded-xl border bg-card p-3 text-sm">Năng lượng: <b>{Math.round(checkInQuery.data.currentCalories)}</b> → <b>{Math.round(checkInQuery.data.proposedCalories)} kcal</b></div><div className="rounded-xl border bg-card p-3 text-sm">Chất đạm: <b>{Math.round(checkInQuery.data.currentProtein)}</b> → <b>{Math.round(checkInQuery.data.proposedProtein)} g</b></div></div>{checkInQuery.data.status === "PENDING" && <div className="flex flex-wrap gap-2"><Button disabled={decisionMutation.isPending || !checkInQuery.data.canApply} onClick={() => decisionMutation.mutate({ id: checkInQuery.data.id, decision: "ACCEPT" })}>Áp dụng đề xuất</Button><Button variant="outline" disabled={decisionMutation.isPending} onClick={() => decisionMutation.mutate({ id: checkInQuery.data.id, decision: "IGNORE" })}>Giữ hiện tại</Button></div>}{!checkInQuery.data.dataSufficient && <p className="text-xs text-amber-700">AnCai không đổi mục tiêu khi dữ liệu nhật ký chưa đủ.</p>}</CardContent></Card>}

      {!rangeReady && <p role="alert" className="text-sm text-amber-700">Chọn ngày bắt đầu không sau ngày kết thúc.</p>}
      {reportQuery.isLoading && <PageLoading />}

      {reportQuery.isError && (
        <ErrorState title="Không thể tải báo cáo tuần" message="Vui lòng kiểm tra kết nối hoặc đăng nhập lại." onRetry={() => void reportQuery.refetch()} retrying={reportQuery.isFetching} />
      )}

      {report && (
        <WeeklyReportContent
          report={report}
          previous={previousQuery.data}
          recommendations={recommendations}
          recommendationsError={recommendationQuery.isError}
          recommendationsRetrying={recommendationQuery.isFetching}
          onRetryRecommendations={() => void recommendationQuery.refetch()}
        />
      )}
    </div>
  );
}

function WeeklyReportContent({
  report,
  previous,
  recommendations,
  recommendationsError = false,
  recommendationsRetrying = false,
  onRetryRecommendations,
}: {
  report: WeeklyReport;
  previous?: WeeklyReport;
  recommendations?: WeeklyRecommendation;
  recommendationsError?: boolean;
  recommendationsRetrying?: boolean;
  onRetryRecommendations?: () => void;
}) {
  const hasNutrition = report.dailyNutrition.some((day) => day.dataIncluded);
  const intakeDays = report.dailyNutrition.map((day) => (day.dataIncluded ? day : { ...day, calories: null, protein: null }));
  // An average without a single complete day is 0 and would look like a real drop.
  const averagesComparable = Boolean(previous && previous.completeNutritionDays > 0 && report.completeNutritionDays > 0);
  const overviewCards = [
    {
      title: "Năng lượng trung bình",
      value: report.averageCalories,
      suffix: "kcal",
      before: averagesComparable ? previous?.averageCalories : undefined,
      icon: Flame,
    },
    {
      title: "Protein trung bình",
      value: report.averageProtein,
      suffix: "g",
      before: averagesComparable ? previous?.averageProtein : undefined,
      icon: Beef,
    },
    {
      title: "Bữa ăn",
      value: report.totalMeals,
      suffix: "",
      before: previous?.totalMeals,
      icon: Utensils,
    },
    {
      title: "Buổi tập",
      value: report.totalWorkouts,
      suffix: "",
      before: previous?.totalWorkouts,
      icon: Dumbbell,
    },
  ];

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">
          <CalendarDays className="mr-1 h-3 w-3" />
          {formatDate(report.fromDate)} – {formatDate(report.toDate)}
        </Badge>

        <Badge variant="secondary">{report.workoutDays} ngày luyện tập</Badge>
        <Badge variant={report.nutritionDataSufficient ? "secondary" : "outline"}>
          Dữ liệu dinh dưỡng: {report.completeNutritionDays}/{report.periodDays} ngày đầy đủ
        </Badge>
      </div>

      <Card className={report.nutritionDataSufficient ? "border-emerald-200" : "border-amber-300 bg-amber-50/50"}>
        <CardContent className="p-5">
          <div className="flex items-center justify-between gap-4"><div><p className="font-semibold">Độ tin cậy báo cáo dinh dưỡng</p><p className="mt-1 text-sm text-muted-foreground">{report.nutritionDataSufficient ? "Đủ dữ liệu để đánh giá xu hướng." : "Các ngày ghi thiếu không được dùng để kết luận bạn ăn quá ít."}</p></div><strong className="text-2xl">{report.nutritionConfidencePercent}%</strong></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-card"><div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, report.nutritionConfidencePercent)}%` }} /></div>
          <p className="mt-2 text-xs text-muted-foreground">{report.partialNutritionDays} ngày ghi thiếu · {report.unloggedNutritionDays} ngày chưa ghi</p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 md:gap-6 xl:grid-cols-4">
        {overviewCards.map((item) => {
          const Icon = item.icon;

          return (
            <Card key={item.title}>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm text-muted-foreground">{item.title}</CardTitle>
                <Icon className="h-5 w-5 text-muted-foreground" />
              </CardHeader>

              <CardContent>
                <p className="text-2xl font-bold md:text-3xl">
                  {number.format(item.value)}
                  {item.suffix && <span className="ml-1 text-sm font-normal text-muted-foreground">{item.suffix}</span>}
                </p>
                {item.before != null && <p className="mt-1 text-xs text-muted-foreground">{comparison(item.value, item.before)}</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 sm:p-5">
        <div className="flex items-start gap-3"><Lightbulb className="mt-0.5 size-5 shrink-0 text-emerald-700"/><div><p className="font-semibold text-emerald-950">Tóm tắt để hành động</p><p className="mt-1 text-sm leading-6 text-emerald-900/70">{buildActionSummary(report)}</p></div></div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:gap-6 xl:grid-cols-4">
        <MacroProgressCard
          title="Mức đạt năng lượng"
          current={report.averageCalories}
          target={report.targetCalories}
          unit="kcal"
          percent={report.caloriesCompliancePercent}
        />

        <MacroProgressCard
          title="Mức đạt protein"
          current={report.averageProtein}
          target={report.targetProtein}
          unit="g"
          percent={report.proteinCompliancePercent}
        />

        <BodyChangeCard
          title="Thay đổi cân nặng"
          start={report.startWeight}
          end={report.endWeight}
          change={report.weightChange}
          unit="kg"
          icon={Scale}
        />

        <BodyChangeCard
          title="Thay đổi vòng eo"
          start={report.startWaist}
          end={report.endWaist}
          change={report.waistChange}
          unit="cm"
          icon={Ruler}
        />
      </div>

      <Card>
        <CardHeader><CardTitle>Ăn uống mỗi ngày</CardTitle></CardHeader>
        <CardContent>
          {hasNutrition ? <IntakeChart days={intakeDays} /> : (
            <EmptyState kind="food" title="Chưa có dữ liệu dinh dưỡng" description="Ghi bữa ăn và xác nhận đủ ngày để xem xu hướng." />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <div className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5" />
              Nhận xét trong tuần
            </div>
          </CardTitle>
        </CardHeader>

        <CardContent>
          {report.insights.length === 0 ? (
            <EmptyState kind="progress" title="Chưa có nhận xét" description="Thêm dữ liệu dinh dưỡng, buổi tập và cơ thể trong khoảng này." />
          ) : (
            <ul className="space-y-3">
              {report.insights.map((insight, index) => (
                <li key={index} className="rounded-xl border bg-slate-50 p-3 text-sm sm:p-4">
                  {insight}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Khuyến nghị thông minh</CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          {recommendations ? (
            recommendations.recommendations.length === 0 ? (
              <EmptyState kind="progress" title="Chưa có khuyến nghị" description={recommendations.summary} />
            ) : (
              <>
                <div className="rounded-xl bg-slate-50 p-4 text-sm text-muted-foreground">{recommendations.summary}</div>

                <div className="grid gap-4 md:grid-cols-2">
                  {recommendations.recommendations.map((item, index) => (
                    <RecommendationCard key={index} item={item} />
                  ))}
                </div>
              </>
            )
          ) : recommendationsError ? (
            <ErrorState
              title="Không thể tải khuyến nghị"
              message="Báo cáo tuần vẫn dùng được. Bạn có thể thử tải lại khuyến nghị."
              onRetry={onRetryRecommendations}
              retrying={recommendationsRetrying}
            />
          ) : (
            <div className="space-y-3" role="status" aria-label="Đang tải khuyến nghị"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-16 w-full rounded-xl" /><Skeleton className="h-16 w-full rounded-xl" /></div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function CoachMetric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border bg-card p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-bold">{value}</p></div>; }

function buildActionSummary(report: WeeklyReport) {
  if (!report.nutritionDataSufficient) return `Chưa đủ dữ liệu để đánh giá lượng ăn. Bạn mới xác nhận ${report.completeNutritionDays}/${report.periodDays} ngày đầy đủ; hãy hoàn tất nhật ký trước khi điều chỉnh mục tiêu.`;
  if (report.totalMeals === 0 && report.totalWorkouts === 0) return "Chưa đủ dữ liệu để đánh giá. Hãy bắt đầu bằng việc ghi một bữa ăn và một hoạt động trong hôm nay.";
  if (report.caloriesCompliancePercent < 85) return "Năng lượng trung bình đang thấp. Ưu tiên thêm một bữa phụ có tinh bột lành mạnh và theo dõi phản hồi cơ thể trong 2–3 ngày.";
  if (report.proteinCompliancePercent < 85) return "Protein đang dưới mục tiêu. Chọn trước một nguồn đạm cho bữa tiếp theo thay vì cố bù dồn vào cuối ngày.";
  if (report.workoutDays < 3) return "Tuần này vận động chưa đều. Đặt ngay một lịch tập ngắn 20–30 phút để tạo điểm neo cho tuần sau.";
  return "Các chỉ số chính đang đi đúng hướng. Giữ nguyên thói quen hiện tại và chỉ thay đổi một yếu tố mỗi tuần để biết điều gì thực sự hiệu quả.";
}

function BodyChangeCard({
  title,
  start,
  end,
  change,
  unit,
  icon: Icon,
}: {
  title: string;
  start: number | null;
  end: number | null;
  change: number | null;
  unit: string;
  icon: ElementType;
}) {
  const displayChange = change == null ? "Chưa có dữ liệu" : `${signed.format(change)} ${unit}`;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-sm text-muted-foreground">{title}</CardTitle>
        <Icon className="h-5 w-5 text-muted-foreground" />
      </CardHeader>

      <CardContent>
        <p className="text-xl font-bold md:text-2xl">{displayChange}</p>

        {start != null && end != null && (
          <p className="mt-1 text-sm text-muted-foreground">
            {number.format(start)} → {number.format(end)} {unit}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
