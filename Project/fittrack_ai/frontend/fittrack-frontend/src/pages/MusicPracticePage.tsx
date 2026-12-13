import { useRef } from "react";
import { toast } from "sonner";

import { useConfirm } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import ErrorState from "@/components/common/ErrorState";
import PageHeader from "@/components/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { getApiErrorMessage } from "@/lib/format";
import { BestBpmCard, MusicMetrics, MusicMetricsSkeleton, WeekChart } from "@/features/music/MusicStats";
import QuickLogCard, { type QuickLogHandle } from "@/features/music/QuickLogCard";
import RecentSessions from "@/features/music/RecentSessions";
import RoutineCard, { type LogPrefill } from "@/features/music/RoutineCard";
import { useMusicSummary } from "@/features/music/useMusicQueries";

export default function MusicPracticePage() {
  const summary = useMusicSummary();
  const logRef = useRef<HTMLDivElement>(null);
  const routineRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<QuickLogHandle>(null);
  const confirming = useRef(false);
  const confirm = useConfirm();

  const jumpTo = (target: HTMLDivElement | null) => {
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const scrollToLog = () => jumpTo(logRef.current);
  const openLog = async (value: LogPrefill) => {
    const state = formRef.current?.status();
    if (confirming.current) return;
    if (state?.busy) { toast.info("Đợi lưu buổi tập trước khi chọn bài khác."); return; }
    if (state?.dirty) {
      confirming.current = true;
      try {
        if (!await confirm({ title: "Thay bản ghi đang nhập?", description: "Các thay đổi chưa lưu sẽ được thay bằng thông tin bài tập đã chọn.", confirmText: "Thay bản ghi", cancelText: "Giữ bản ghi" })) return;
      } finally {
        confirming.current = false;
      }
      if (formRef.current?.status().busy) return;
    }
    formRef.current?.prefill(value);
    scrollToLog();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Luyện tập hôm nay" description="Mỗi ngày 15–20 phút cho ghi-ta hoặc sáo trúc. Tập ngắn mà đều sẽ tiến bộ nhanh hơn tập dồn." />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => jumpTo(routineRef.current)}>Tập hôm nay</Button>
        <Button variant="outline" onClick={() => jumpTo(historyRef.current)}>Tập lại từ lịch sử</Button>
        <Button variant="outline" onClick={scrollToLog}>Ghi nhanh</Button>
      </div>

      {summary.isLoading ? (
        <MusicMetricsSkeleton />
      ) : summary.isError || !summary.data ? (
        <ErrorState
          title="Không tải được thống kê luyện tập"
          message={getApiErrorMessage(summary.error, "Bạn vẫn có thể tập theo bài hôm nay.")}
          onRetry={() => void summary.refetch()}
          retrying={summary.isFetching}
        />
      ) : (
        <MusicMetrics summary={summary.data} />
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div ref={routineRef} tabIndex={-1} className="scroll-mt-20">
          <RoutineCard best={summary.data?.bestBpmByExercise ?? []} onLog={openLog} />
        </div>
        <div ref={logRef} tabIndex={-1} className="scroll-mt-20">
          <QuickLogCard ref={formRef} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {summary.isLoading ? (
          <>
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </>
        ) : summary.data ? (
          <>
            <WeekChart summary={summary.data} />
            <BestBpmCard summary={summary.data} />
          </>
        ) : null}
        <div ref={historyRef} tabIndex={-1} className="scroll-mt-20 lg:col-span-3">
          <RecentSessions onStart={() => jumpTo(routineRef.current)} onRepeat={openLog} />
        </div>
      </div>
    </div>
  );
}
