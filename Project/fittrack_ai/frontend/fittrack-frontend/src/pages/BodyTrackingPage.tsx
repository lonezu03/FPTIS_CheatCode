import { IMAGE_FILE_TYPES, imageFileMessage, readImageFile } from "@/lib/image-file";
import { parseDecimal, toBodyPayload, validateBodyDraft, type BodyDraft } from "@/components/quickadd/quick-add-validation";
import { useState } from "react";
import { useConfirm } from "@/components/common/ConfirmDialog";
import axios from "axios";
import { createBodyMeasurement, deleteBodyMeasurement, getBodyMeasurementsPage, updateBodyMeasurement, type BodyMeasurement } from "../api/body.api";
import { collectPages, csvDate, csvFileDate, downloadCsv, type CsvColumn } from "@/lib/csv";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDate, getApiErrorMessage, toLocalDateInput } from "../lib/format";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import BodyTrendChart from "@/components/charts/BodyTrendChart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import PageHeader from "../components/PageHeader";
import TableLoading from "../components/common/TableLoading";
import EmptyState from "../components/common/EmptyState";
import ErrorState from "../components/common/ErrorState";
import DataPagination from "../components/common/DataPagination";
import { useServerPagination } from "../hooks/useServerPagination";
import FormField from "../components/common/FormField";
import { createProgressPhoto, deleteProgressPhoto, getProgressPhotos } from "../api/progress-photo.api";
import { Camera, Download, Pencil, Trash2 } from "lucide-react";

/** Export reads at most 50 pages × 100 measurements. */
const BODY_EXPORT_MAX_PAGES = 50;
const bodyCsvColumns: CsvColumn<BodyMeasurement>[] = [
  { header: "Ngày", value: (row) => csvDate(row.recordDate) },
  { header: "Cân nặng (kg)", value: (row) => row.weight },
  { header: "Vòng eo (cm)", value: (row) => row.waist },
  { header: "Vòng ngực (cm)", value: (row) => row.chest },
  { header: "Vòng tay (cm)", value: (row) => row.arm },
  { header: "Vòng đùi (cm)", value: (row) => row.thigh },
];

const bodyFields = [
  { key: "weight", label: "Cân nặng", unit: "kg", hint: "Đo vào cùng một thời điểm trong ngày để dễ so sánh.", required: true },
  { key: "waist", label: "Vòng eo", unit: "cm", hint: "Đo ngang rốn, thả lỏng bụng và không siết dây." },
  { key: "chest", label: "Vòng ngực", unit: "cm", hint: "Đo quanh phần đầy nhất của ngực, giữ thước song song mặt đất." },
  { key: "arm", label: "Vòng bắp tay", unit: "cm", hint: "Đo quanh phần lớn nhất của bắp tay khi thả lỏng." },
  { key: "thigh", label: "Vòng đùi", unit: "cm", hint: "Đo quanh phần lớn nhất của đùi khi đứng thẳng." },
] as const;

const POSE_LABELS: Record<string, string> = { FRONT: "Chính diện", SIDE: "Nghiêng", BACK: "Phía sau", OTHER: "Góc khác" };

function emptyDraft(recordDate: string): BodyDraft {
  return { recordDate, weight: "", waist: "", chest: "", arm: "", thigh: "" };
}

function draftOf(item: BodyMeasurement): BodyDraft {
  const text = (value: number | null) => (value == null ? "" : String(value));
  return { recordDate: item.recordDate, weight: text(item.weight), waist: text(item.waist), chest: text(item.chest), arm: text(item.arm), thigh: text(item.thigh) };
}

/** `last` only shows the previous values as placeholders: nothing is saved unless it was typed. */
function BodyFields({ idPrefix, draft, onChange, last, hints, collapse }: { idPrefix: string; draft: BodyDraft; onChange: (draft: BodyDraft) => void; last?: BodyMeasurement; hints?: boolean; collapse?: boolean }) {
  const [weightField, ...others] = bodyFields.map((field) => (
    <FormField key={field.key} label={field.label} htmlFor={`${idPrefix}-${field.key}`} unit={field.unit} hint={hints ? field.hint : undefined} required={"required" in field}>
      <Input id={`${idPrefix}-${field.key}`} inputMode="decimal" value={draft[field.key]}
        placeholder={last?.[field.key] == null ? ("required" in field ? "Ví dụ: 65,5" : "Bỏ trống nếu không đo") : `Lần trước: ${last[field.key]}`}
        onChange={(event) => onChange({ ...draft, [field.key]: event.target.value })} />
    </FormField>
  ));
  if (!collapse) return <>{weightField}{others}</>;
  return (
    <>
      {weightField}
      <details className="rounded-xl border">
        <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium">Thêm số đo vòng (không bắt buộc)</summary>
        <div className="space-y-4 border-t p-3">{others}</div>
      </details>
    </>
  );
}

export default function BodyTrackingPage() {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const today = toLocalDateInput();

  const [draft, setDraft] = useState(() => emptyDraft(today));
  const [photoData, setPhotoData] = useState("");
  const [photoPose, setPhotoPose] = useState("FRONT");
  const [editingBody, setEditingBody] = useState<{ id: string; draft: BodyDraft } | null>(null);
  const measurementPager = useServerPagination(20);
  const [exporting, setExporting] = useState(false);
  const exportMeasurements = async () => {
    setExporting(true);
    try {
      const { items: all, truncated } = await collectPages((page) => getBodyMeasurementsPage(page, 100), { maxPages: BODY_EXPORT_MAX_PAGES });
      if (!all.length) { toast.info("Chưa có chỉ số để xuất."); return; }
      const rows = [...all].sort((a, b) => a.recordDate.localeCompare(b.recordDate) || a.createdAt.localeCompare(b.createdAt));
      downloadCsv(`chi-so-co-the-${csvFileDate()}`, rows, bodyCsvColumns);
      if (truncated) toast.warning(`Chỉ xuất ${rows.length} lần đo gần nhất.`);
      else toast.success(`Đã xuất ${rows.length} lần đo.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không xuất được chỉ số cơ thể."));
    } finally {
      setExporting(false);
    }
  };

  const measurementsQuery = useQuery({
    queryKey: ["body-measurements", measurementPager.page, measurementPager.pageSize],
    queryFn: () => getBodyMeasurementsPage(measurementPager.page - 1, measurementPager.pageSize),
    placeholderData: (previous) => previous,
  });
  /** The chart does not follow the page of the table: it always reads the latest 100 measurements. */
  const trendQuery = useQuery({ queryKey: ["body-measurements", "trend"], queryFn: () => getBodyMeasurementsPage(0, 100) });
  const photosQuery = useQuery({ queryKey: ["progress-photos"], queryFn: getProgressPhotos });

  const items = measurementsQuery.data?.content ?? [];
  const measurementPagination = {
    ...measurementPager,
    paginatedItems: items,
    totalItems: measurementsQuery.data?.totalElements ?? 0,
    totalPages: Math.max(1, measurementsQuery.data?.totalPages ?? 1),
  };

  const refresh = () => {
    for (const key of ["body-measurements", "dashboard-progress", "weekly-report", "weekly-recommendations", "achievements"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  };

  const createMutation = useMutation({
    mutationFn: createBodyMeasurement,
    onSuccess: () => {
      toast.success("Đã lưu chỉ số");
      setDraft(emptyDraft(today));
      refresh();
    },
    onError: (error) => {
      const message = axios.isAxiosError(error) ? error.response?.data?.message : undefined;
      toast.error(message || "Không thể lưu chỉ số");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteBodyMeasurement,
    onSuccess: () => {
      toast.success("Đã xóa chỉ số");
      refresh();
    },
    onError: (error) => {
      const message = axios.isAxiosError(error) ? error.response?.data?.message : undefined;
      toast.error(message || "Không thể xóa chỉ số");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, draft: changed }: { id: string; draft: BodyDraft }) => updateBodyMeasurement(id, toBodyPayload(changed)),
    onSuccess: () => {
      toast.success("Đã cập nhật chỉ số");
      setEditingBody(null);
      refresh();
    },
    onError: (error) => {
      const message = axios.isAxiosError(error) ? error.response?.data?.message : undefined;
      toast.error(message || "Không thể cập nhật chỉ số");
    },
  });
  const photoMutation = useMutation({ mutationFn: () => createProgressPhoto({ imageUrl: photoData, takenDate: draft.recordDate || today, pose: photoPose, weight: photoWeight(draft.weight) }), onSuccess: async () => { toast.success("Đã lưu ảnh tiến độ"); setPhotoData(""); await queryClient.invalidateQueries({ queryKey: ["progress-photos"] }); }, onError: (error) => { const message = axios.isAxiosError(error) ? error.response?.data?.message : undefined; toast.error(message || "Không thể lưu ảnh tiến độ"); } });
  const deletePhotoMutation = useMutation({ mutationFn: deleteProgressPhoto, onSuccess: () => queryClient.invalidateQueries({ queryKey: ["progress-photos"] }) });

  const save = (value: BodyDraft, send: () => void) => {
    const message = Object.values(validateBodyDraft(value, today)).find(Boolean);
    if (message) toast.error(message);
    else send();
  };

  const handleDelete = async (id: string, recordDate: string) => {
    const ok = await confirm({
      title: "Xóa chỉ số cơ thể?",
      description: `Chỉ số đo ngày ${formatDate(recordDate)} sẽ bị xóa và không khôi phục được.`,
      confirmText: "Xóa",
      destructive: true,
    });
    if (!ok) {
      return;
    }

    deleteMutation.mutate(id);
  };

  if (measurementsQuery.isLoading) {
    return <div className="space-y-4 md:space-y-6" role="status" aria-label="Đang tải chỉ số cơ thể"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full rounded-2xl" /><Skeleton className="h-72 w-full rounded-2xl" /><TableLoading rows={4} /></div>;
  }

  if (measurementsQuery.isError) {
    return <ErrorState title="Không thể tải chỉ số cơ thể" message="Vui lòng thử lại." onRetry={() => void measurementsQuery.refetch()} retrying={measurementsQuery.isFetching} />;
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader title="Chỉ số cơ thể" />

      <div className="grid gap-4 md:gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
          <CardTitle>Thêm chỉ số</CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            <FormField label="Ngày đo" htmlFor="body-record-date" hint="Chọn ngày bạn thực hiện các phép đo này." required>
              <Input id="body-record-date" type="date" max={today} value={draft.recordDate} onChange={(event) => setDraft({ ...draft, recordDate: event.target.value })} />
            </FormField>

            <BodyFields idPrefix="body" draft={draft} onChange={setDraft} last={trendQuery.data?.content[0] ?? (measurementPager.page === 1 ? items[0] : undefined)} hints collapse />

            <Button className="w-full" onClick={() => save(draft, () => createMutation.mutate(toBodyPayload(draft)))} disabled={createMutation.isPending}>
            {createMutation.isPending ? "Đang lưu..." : "Lưu chỉ số"}
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Biểu đồ tiến độ</CardTitle>
          </CardHeader>

          <CardContent>
            <BodyTrendChart points={(trendQuery.data?.content ?? items).map((item) => ({ ...item, date: item.recordDate }))} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Camera className="size-5 text-emerald-700" /> Ảnh tiến độ</CardTitle></CardHeader>
        <CardContent className="space-y-4"><p className="text-sm text-muted-foreground">Chụp cùng góc và ánh sáng để dễ so sánh. Chỉ bạn xem được ảnh.</p><div className="grid gap-3 sm:grid-cols-[1fr_180px_auto]"><Input type="file" aria-label="Chọn ảnh tiến độ" accept={IMAGE_FILE_TYPES.join(",")} onChange={event => { const file = event.target.files?.[0]; setPhotoData(""); if (file) readImageFile(file).then(setPhotoData, error => toast.error(imageFileMessage(error))); }} /><select className="h-10 rounded-md border bg-background px-3 text-sm" aria-label="Góc chụp" value={photoPose} onChange={event => setPhotoPose(event.target.value)}><option value="FRONT">Chính diện</option><option value="SIDE">Nghiêng</option><option value="BACK">Phía sau</option><option value="OTHER">Góc khác</option></select><Button disabled={!photoData || photoMutation.isPending} onClick={() => photoMutation.mutate()}>{photoMutation.isPending ? "Đang tải..." : "Lưu ảnh"}</Button></div>{photosQuery.isLoading ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-label="Đang tải ảnh tiến độ">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="aspect-[3/4] rounded-2xl" />)}</div> : photosQuery.isError ? <ErrorState title="Không tải được ảnh tiến độ" message="Vui lòng thử lại." onRetry={() => void photosQuery.refetch()} retrying={photosQuery.isFetching} /> : photosQuery.data && photosQuery.data.length > 0 ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{photosQuery.data.map(photo => <div key={photo.id} className="group relative overflow-hidden rounded-2xl border bg-muted/20"><img className="aspect-[3/4] w-full object-cover" src={photo.imageUrl} alt={`Tiến độ ${photo.takenDate}`} /><div className="flex items-center justify-between p-3"><div><p className="text-sm font-semibold">{photo.takenDate}</p><p className="text-xs text-muted-foreground">{photo.weight ? `${photo.weight} kg · ` : ""}{POSE_LABELS[photo.pose] ?? photo.pose}</p></div><Button size="icon" variant="ghost" aria-label={`Xóa ảnh tiến độ ngày ${photo.takenDate}`} disabled={deletePhotoMutation.isPending} onClick={async () => { if (await confirm({ title: "Xóa ảnh tiến độ?", description: `Ảnh ngày ${photo.takenDate} sẽ bị xóa vĩnh viễn.`, confirmText: "Xóa", destructive: true })) deletePhotoMutation.mutate(photo.id); }}><Trash2 className="size-4 text-red-600" /></Button></div></div>)}</div> : <EmptyState kind="progress" title="Chưa có ảnh tiến độ" description="Thêm ảnh đầu tiên để theo dõi thay đổi cơ thể theo thời gian." />}</CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle>Lịch sử chỉ số</CardTitle>
          <Button variant="outline" size="sm" disabled={exporting || items.length === 0} onClick={() => void exportMeasurements()}>
            <Download className="size-4" /> {exporting ? "Đang xuất..." : "Xuất CSV"}
          </Button>
        </CardHeader>

        <CardContent>
          {items.length === 0 ? (
            <EmptyState kind="progress" title="Chưa có chỉ số" description="Lưu chỉ số đầu tiên để bắt đầu theo dõi." actionLabel="Thêm chỉ số đầu tiên" onAction={() => { const field = document.getElementById("body-weight"); field?.scrollIntoView({ behavior: "smooth", block: "center" }); field?.focus({ preventScroll: true }); }} />
          ) : (
            <div className="w-full overflow-x-auto">
            <ul className="divide-y md:hidden">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{item.weight == null ? "—" : `${item.weight} kg`} <span className="font-normal text-muted-foreground">· {formatDate(item.recordDate)}</span></p>
                    <p className="text-xs text-muted-foreground">{girthText(item)}</p>
                  </div>
                  <Button variant="ghost" size="icon" aria-label={`Sửa chỉ số ngày ${formatDate(item.recordDate)}`} onClick={() => setEditingBody({ id: item.id, draft: draftOf(item) })}><Pencil className="size-4" /></Button>
                  <Button variant="ghost" size="icon" className="text-red-700" aria-label={`Xóa chỉ số ngày ${formatDate(item.recordDate)}`} disabled={deleteMutation.isPending} onClick={() => void handleDelete(item.id, item.recordDate)}><Trash2 className="size-4" /></Button>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ngày</TableHead>
                  <TableHead>Cân nặng</TableHead>
                  <TableHead>Vòng eo</TableHead>
                  <TableHead>Vòng ngực</TableHead>
                  <TableHead>Vòng tay</TableHead>
                  <TableHead>Vòng đùi</TableHead>
                  <TableHead>Thao tác</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {measurementPagination.paginatedItems.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{formatDate(item.recordDate)}</TableCell>
                    <TableCell>{item.weight == null ? "—" : `${item.weight} kg`}</TableCell>
                    <TableCell>{item.waist == null ? "—" : `${item.waist} cm`}</TableCell>
                    <TableCell>{item.chest == null ? "—" : `${item.chest} cm`}</TableCell>
                    <TableCell>{item.arm == null ? "—" : `${item.arm} cm`}</TableCell>
                    <TableCell>{item.thigh == null ? "—" : `${item.thigh} cm`}</TableCell>
                    <TableCell className="space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setEditingBody({ id: item.id, draft: draftOf(item) })
                        }
                      >
                        Sửa
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => void handleDelete(item.id, item.recordDate)}
                        disabled={deleteMutation.isPending}
                      >
                        Xóa
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            <DataPagination
              page={measurementPagination.page}
              pageSize={measurementPagination.pageSize}
              totalItems={measurementPagination.totalItems}
              totalPages={measurementPagination.totalPages}
              onPageChange={measurementPagination.setPage}
              onPageSizeChange={measurementPagination.setPageSize}
            />
          </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={!!editingBody}
        onOpenChange={(open) => {
          if (!open) {
            setEditingBody(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sửa chỉ số</DialogTitle>
          </DialogHeader>

          {editingBody && (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Ngày đo" htmlFor="edit-body-date" className="sm:col-span-2" required>
                <Input id="edit-body-date" type="date" max={today} value={editingBody.draft.recordDate} onChange={(event) => setEditingBody({ ...editingBody, draft: { ...editingBody.draft, recordDate: event.target.value } })} />
              </FormField>
              <BodyFields idPrefix="edit-body" draft={editingBody.draft} onChange={(changed) => setEditingBody({ ...editingBody, draft: changed })} />

              <Button className="w-full sm:col-span-2" onClick={() => save(editingBody.draft, () => updateMutation.mutate(editingBody))} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? "Đang lưu..." : "Lưu thay đổi"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function girthText(item: BodyMeasurement) {
  const parts = bodyFields.flatMap(({ key, label }) => (key === "weight" || item[key] == null ? [] : [`${label.replace("Vòng ", "")} ${item[key]}`]));
  return parts.length ? `${parts.join(" · ")} cm` : "Chỉ ghi cân nặng";
}

function photoWeight(text: string) {
  const value = parseDecimal(text);
  return value && Number.isFinite(value) ? value : undefined;
}
