import { useState } from "react";
import { Download, Guitar, Trash2, Wind } from "lucide-react";
import { toast } from "sonner";

import { getMusicSessions, type MusicInstrument, type MusicSession } from "@/api/music.api";

import { useConfirm } from "@/components/common/ConfirmDialog";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { collectPages, csvDate, csvFileDate, downloadCsv, type CsvColumn } from "@/lib/csv";
import { formatDate, getApiErrorMessage } from "@/lib/format";
import { INSTRUMENT_LABEL, exerciseLabel } from "./exercises";
import { formatMinutes } from "./music-utils";
import { SectionCard } from "./MusicParts";
import type { LogPrefill } from "./RoutineCard";
import { RECENT_SESSIONS_SIZE, useDeleteMusicSession, useRecentMusicSessions } from "./useMusicQueries";

/** Export reads at most 50 pages × 100 sessions. */
const MUSIC_EXPORT_MAX_PAGES = 50;
const musicCsvColumns: CsvColumn<MusicSession>[] = [
  { header: "Ngày", value: (row) => csvDate(row.practicedOn) },
  { header: "Nhạc cụ", value: (row) => INSTRUMENT_LABEL[row.instrument] ?? row.instrument },
  { header: "Bài tập", value: (row) => exerciseLabel(row.exerciseKey) },
  { header: "Số phút", value: (row) => row.minutes },
  { header: "BPM", value: (row) => row.bpm },
  { header: "Ghi chú", value: (row) => row.note },
];

export default function RecentSessions({ onStart, onRepeat }: { onStart: () => void; onRepeat: (value: LogPrefill) => void }) {
  const [page, setPage] = useState(0);
  const [instrument, setInstrument] = useState<MusicInstrument | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const filters = { instrument: instrument || undefined, from: from || undefined, to: to || undefined };
  const invalidRange = Boolean(from && to && from > to);
  const filtered = Boolean(instrument || from || to);
  const sessions = useRecentMusicSessions({ ...filters, page, size: RECENT_SESSIONS_SIZE }, !invalidRange);
  const remove = useDeleteMusicSession();
  const confirm = useConfirm();
  const [exporting, setExporting] = useState(false);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const { items, truncated } = await collectPages((page) => getMusicSessions({ ...filters, page, size: 100 }), { maxPages: MUSIC_EXPORT_MAX_PAGES });
      if (!items.length) { toast.info("Chưa có buổi tập để xuất."); return; }
      const rows = [...items].sort((a, b) => a.practicedOn.localeCompare(b.practicedOn) || a.createdAt.localeCompare(b.createdAt));
      downloadCsv(`luyen-nhac-${csvFileDate()}`, rows, musicCsvColumns);
      if (truncated) toast.warning(`Chỉ xuất ${rows.length} buổi tập gần nhất.`);
      else toast.success(`Đã xuất ${rows.length} buổi tập.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không xuất được buổi tập."));
    } finally {
      setExporting(false);
    }
  };

  const askDelete = async (id: string, label: string, date: string) => {
    const ok = await confirm({
      title: "Xóa buổi tập?",
      description: `${label} ngày ${formatDate(date)} sẽ bị xóa khỏi thống kê và chuỗi ngày.`,
      confirmText: "Xóa",
      destructive: true,
    });
    if (ok) remove.mutate(id);
  };

  return (
    <SectionCard
      title="Lịch sử luyện tập"
      action={!invalidRange && sessions.data?.totalElements ? (
        <Button type="button" variant="outline" size="sm" disabled={exporting} onClick={() => void exportCsv()} title="Xuất các buổi tập theo bộ lọc">
          <Download className="size-4" /> {exporting ? "Đang xuất..." : "Xuất CSV"}
        </Button>
      ) : undefined}
    >
      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        <label className="grid min-w-0 gap-1 text-sm">Lọc nhạc cụ<select className="h-10 rounded-xl border bg-background px-2" value={instrument} onChange={(event) => { setInstrument(event.target.value as MusicInstrument | ""); setPage(0); }}>
          <option value="">Tất cả</option><option value="GUITAR">Ghi-ta</option><option value="FLUTE">Sáo trúc</option>
        </select></label>
        <label className="grid min-w-0 gap-1 text-sm">Từ ngày<Input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(0); }} /></label>
        <label className="grid min-w-0 gap-1 text-sm">Đến ngày<Input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(0); }} /></label>
      </div>
      {invalidRange ? <p role="alert" className="text-sm text-destructive">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p> : sessions.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-12 rounded-xl" />
          ))}
        </div>
      ) : sessions.isError ? (
        <ErrorState
          title="Không tải được buổi tập"
          message={getApiErrorMessage(sessions.error, "Vui lòng thử lại.")}
          onRetry={() => void sessions.refetch()}
          retrying={sessions.isFetching}
        />
      ) : !sessions.data?.content.length ? (
        <EmptyState compact title={page > 0 ? "Không còn buổi tập trên trang này" : filtered ? "Không có buổi tập phù hợp" : "Chưa có buổi tập nào"} description={page > 0 ? "Quay lại trang trước để tiếp tục xem." : filtered ? "Thử đổi nhạc cụ hoặc khoảng ngày." : "Tập theo bài hôm nay rồi bấm Ghi buổi tập."} actionLabel={page > 0 ? "Về trang trước" : filtered ? undefined : "Bắt đầu bài hôm nay"} onAction={page > 0 ? () => setPage((value) => value - 1) : filtered ? undefined : onStart} />
      ) : (
        <ul className="divide-y">
          {sessions.data.content.map((session) => {
            const Icon = session.instrument === "GUITAR" ? Guitar : Wind;
            const label = exerciseLabel(session.exerciseKey);
            return (
              <li key={session.id} className="flex items-start gap-3 py-2.5">
                <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${session.instrument === "GUITAR" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{label}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(session.practicedOn)} · {formatMinutes(session.minutes)}
                    {session.bpm ? ` · ${session.bpm} BPM` : ""}
                  </p>
                  {session.note && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{session.note}</p>}
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => onRepeat(session)}>Tập lại</Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Xóa buổi tập ${label}`}
                  disabled={remove.isPending && remove.variables === session.id}
                  onClick={() => void askDelete(session.id, label, session.practicedOn)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {!invalidRange && sessions.data && (page > 0 || sessions.data.totalPages > 1) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Trang trước</Button>
          <span className="text-sm text-muted-foreground">Trang {page + 1} / {Math.max(page + 1, sessions.data.totalPages)}</span>
          <Button type="button" size="sm" variant="outline" disabled={page + 1 >= sessions.data.totalPages} onClick={() => setPage((value) => value + 1)}>Trang sau</Button>
        </div>
      )}
    </SectionCard>
  );
}
