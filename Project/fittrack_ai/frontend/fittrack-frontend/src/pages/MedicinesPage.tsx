import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellOff, Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { createMedicine, deleteMedicine, getMedicineDoses, getMedicines, updateMedicine, type Medicine, type MedicineDose, type MedicinePayload } from "@/api/medicine.api";
import { useConfirm } from "@/components/common/ConfirmDialog";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import TableLoading from "@/components/common/TableLoading";
import PageHeader from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { lowStock, quantity, scheduleText, stockText } from "@/features/medicine/medicine-labels";
import MedicineDialog from "@/features/medicine/MedicineDialog";
import { useRecordDose } from "@/features/medicine/useRecordDose";
import { formatDate, getApiErrorMessage } from "@/lib/format";
import { shiftDay, vietnamTime, vietnamToday } from "@/lib/vietnam-time";

/** The server keeps records for this many days back. */
const HISTORY_DAYS = 62;

export default function MedicinesPage() {
  const client = useQueryClient();
  const confirm = useConfirm();
  const [editor, setEditor] = useState<{ item: Medicine | null } | null>(null);
  const list = useQuery({ queryKey: ["medicines", "list"], queryFn: getMedicines });
  const refresh = () => client.invalidateQueries({ queryKey: ["medicines"] });
  const save = useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: MedicinePayload }) => (id ? updateMedicine(id, payload) : createMedicine(payload)),
    onSuccess: (saved) => { setEditor(null); void refresh(); toast.success(`Đã lưu ${saved.name}`); },
    onError: (error) => toast.error(getApiErrorMessage(error, "Không thể lưu thuốc")),
  });
  const remove = useMutation({
    mutationFn: deleteMedicine,
    onSuccess: () => { void refresh(); toast.success("Đã xóa thuốc"); },
    onError: (error) => toast.error(getApiErrorMessage(error, "Không thể xóa thuốc")),
  });
  const askRemove = async (item: Medicine) => {
    if (await confirm({ title: "Xóa thuốc?", description: `"${item.name}" và lịch sử uống sẽ bị xóa. Nếu chỉ ngừng uống, hãy sửa và đặt ngày kết thúc.`, confirmText: "Xóa", destructive: true })) remove.mutate(item.id);
  };

  const medicines = list.data ?? [];
  const groups: Array<[string, Medicine[]]> = [
    ["Đang dùng", medicines.filter((item) => !item.finished)],
    ["Đã kết thúc", medicines.filter((item) => item.finished)],
  ];

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeader title="Thuốc & vitamin" />
        <Button onClick={() => setEditor({ item: null })}><Plus className="size-4" />Thêm thuốc</Button>
      </div>
      {list.isLoading ? <TableLoading rows={4} rowClassName="h-20 rounded-2xl" label="Đang tải thuốc" />
        : list.isError ? <ErrorState title="Không tải được danh sách thuốc" message={getApiErrorMessage(list.error, "Vui lòng thử lại.")} onRetry={() => void list.refetch()} retrying={list.isFetching} />
        : medicines.length === 0 ? (
          <EmptyState kind="notification" title="Chưa có thuốc nào" description="Lưu thuốc hoặc vitamin kèm giờ uống. Bạn được nhắc đúng giờ và biết khi nào sắp hết."
            actionLabel="Thêm thuốc đầu tiên" onAction={() => setEditor({ item: null })} />
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <DayDoses medicines={medicines} />
            <div className="min-w-0 space-y-5">
              {groups.map(([label, rows]) => rows.length > 0 && (
                <section key={label} aria-label={label} className="space-y-2">
                  <h2 className="text-sm font-semibold text-muted-foreground">{label}</h2>
                  <ul className="space-y-2">
                    {rows.map((item) => <MedicineRow key={item.id} item={item} onEdit={() => setEditor({ item })} onRemove={() => void askRemove(item)} />)}
                  </ul>
                </section>
              ))}
              <p className="text-xs text-muted-foreground">Trang này chỉ nhắc và ghi lại. Liều dùng, uống bù khi quên cữ: hỏi bác sĩ hoặc dược sĩ.</p>
            </div>
          </div>
        )}
      {editor && <MedicineDialog key={editor.item?.id ?? "new"} item={editor.item} pending={save.isPending} onClose={() => setEditor(null)} onSave={(payload) => save.mutate({ id: editor.item?.id, payload })} />}
    </div>
  );
}

function DayDoses({ medicines }: { medicines: Medicine[] }) {
  const today = vietnamToday();
  const [date, setDate] = useState(today);
  const record = useRecordDose();
  const doses = useQuery({ queryKey: ["medicines", "doses", date], queryFn: () => getMedicineDoses(date, date) });
  const rows = doses.data ?? [];
  const times = [...new Set(rows.map((dose) => dose.time))];
  const whenNeeded = medicines.filter((item) => item.times.length === 0 && !item.finished);
  const future = date > today;
  const set = (records: MedicineDose[], status: MedicineDose["status"]) => record.mutate(records.map((dose) => ({ ...dose, status })));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle role="heading" aria-level={2}>{date === today ? "Hôm nay" : formatDate(date)}</CardTitle>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" aria-label="Ngày trước" disabled={date <= shiftDay(today, -HISTORY_DAYS)} onClick={() => setDate(shiftDay(date, -1))}><ChevronLeft className="size-4" /></Button>
          {date !== today && <Button variant="outline" onClick={() => setDate(today)}>Hôm nay</Button>}
          <Button variant="outline" size="icon" aria-label="Ngày sau" disabled={date >= shiftDay(today, 7)} onClick={() => setDate(shiftDay(date, 1))}><ChevronRight className="size-4" /></Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {doses.isLoading ? <TableLoading rows={3} rowClassName="h-14 rounded-xl" label="Đang tải cữ thuốc" />
          : doses.isError ? <ErrorState title="Không tải được cữ thuốc" message="Vui lòng thử lại." onRetry={() => void doses.refetch()} retrying={doses.isFetching} />
          : rows.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Không có cữ thuốc nào.</p>
          : times.map((time) => {
            const slot = rows.filter((dose) => dose.time === time);
            const open = slot.filter((dose) => !dose.status);
            return (
              <section key={time} aria-label={`Cữ ${time}`} className="space-y-1.5">
                <div className="flex min-h-9 items-center justify-between gap-2">
                  <h3 className="font-semibold tabular-nums">{time}{open.some((dose) => dose.late) && <span className="ml-2 text-xs font-medium text-red-700">Đã qua giờ, chưa ghi</span>}</h3>
                  {open.length > 1 && !future && <Button size="sm" variant="ghost" disabled={record.isPending} onClick={() => set(open, "TAKEN")}><Check className="size-4" />Đã uống cả {open.length}</Button>}
                </div>
                <ul className="space-y-1.5">
                  {slot.map((dose) => (
                    <li key={dose.medicineId} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2">
                      <span className="min-w-32 flex-1"><span className="block font-medium break-words">{dose.name}</span><span className="text-xs text-muted-foreground">{quantity(dose.amount, dose.unit)}</span></span>
                      {dose.status ? <>
                        <Badge variant={dose.status === "TAKEN" ? "default" : "secondary"}>{dose.status === "TAKEN" ? "Đã uống" : "Bỏ qua"}</Badge>
                        <Button size="icon" variant="ghost" disabled={record.isPending} aria-label={`Bỏ ghi ${dose.name} cữ ${dose.time}`} onClick={() => set([dose], null)}><Undo2 className="size-4" /></Button>
                      </> : !future && <span className="flex gap-1">
                        <Button size="sm" variant="ghost" className="min-h-10" disabled={record.isPending} aria-label={`Bỏ qua ${dose.name} cữ ${dose.time}`} onClick={() => set([dose], "SKIPPED")}>Bỏ qua</Button>
                        <Button size="sm" className="min-h-10" disabled={record.isPending} aria-label={`Đã uống ${dose.name} cữ ${dose.time}`} onClick={() => set([dose], "TAKEN")}><Check className="size-4" />Đã uống</Button>
                      </span>}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        {date === today && whenNeeded.length > 0 && (
          <section aria-label="Khi cần" className="space-y-1.5 border-t pt-3">
            <h3 className="text-sm font-semibold text-muted-foreground">Khi cần</h3>
            {whenNeeded.map((item) => (
              <div key={item.id} className="flex min-h-12 items-center justify-between gap-3">
                <span className="min-w-0"><span className="block font-medium break-words">{item.name}</span><span className="text-xs text-muted-foreground">{quantity(item.amount, item.unit)}</span></span>
                <Button size="sm" variant="outline" className="min-h-10 shrink-0" disabled={record.isPending} aria-label={`Vừa uống ${item.name}`}
                  onClick={() => record.mutate([{ medicineId: item.id, date: vietnamToday(), time: vietnamTime(), status: "TAKEN" }])}><Check className="size-4" />Vừa uống</Button>
              </div>
            ))}
          </section>
        )}
      </CardContent>
    </Card>
  );
}

function MedicineRow({ item, onEdit, onRemove }: { item: Medicine; onEdit: () => void; onRemove: () => void }) {
  const stock = stockText(item);
  const low = lowStock(item);
  return (
    <li className="flex items-start gap-2 rounded-2xl border bg-card p-3 sm:p-4">
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="font-semibold break-words">{item.name}</h3>
          {low && <Badge variant="destructive">Sắp hết</Badge>}
        </div>
        <p className="text-sm">{quantity(item.amount, item.unit)} · {scheduleText(item)}</p>
        <p className="text-xs text-muted-foreground">
          {[item.endDate && `Đến ${formatDate(item.endDate)}`, stock, item.dueDoses > 0 && `Đã uống ${item.takenDoses}/${item.dueDoses} cữ trong 30 ngày`].filter(Boolean).join(" · ")}
          {item.times.length > 0 && !item.reminderEnabled && <span className="ml-1.5 whitespace-nowrap"><BellOff className="mr-0.5 inline size-3" />Không nhắc</span>}
        </p>
        {item.note && <p className="text-sm break-words text-muted-foreground">{item.note}</p>}
      </div>
      <div className="flex shrink-0">
        <Button variant="ghost" size="icon" aria-label={`Sửa ${item.name}`} onClick={onEdit}><Pencil className="size-4" /></Button>
        <Button variant="ghost" size="icon" className="text-red-700" aria-label={`Xóa ${item.name}`} onClick={onRemove}><Trash2 className="size-4" /></Button>
      </div>
    </li>
  );
}
