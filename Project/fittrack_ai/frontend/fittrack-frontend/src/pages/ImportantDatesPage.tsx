import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellOff, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createImportantDate, deleteImportantDate, getImportantDates, updateImportantDate,
  type ImportantDate, type ImportantDateKind, type ImportantDatePayload,
} from "@/api/important-date.api";
import { useConfirm } from "@/components/common/ConfirmDialog";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import TableLoading from "@/components/common/TableLoading";
import PageHeader from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { countdown, KINDS, remindLabel, ruleText, solarAndLunar, yearsText } from "@/features/dates/date-labels";
import ImportantDateDialog, { type DatePreset } from "@/features/dates/ImportantDateDialog";
import LunarConverter from "@/features/dates/LunarConverter";
import { formatDate, getApiErrorMessage } from "@/lib/format";
import { upcomingHolidays } from "@/lib/holidays";
import { lunarText, lunarYearName, toLunar } from "@/lib/lunar";

type Editor = { item: ImportantDate | null; preset?: DatePreset };

const presets: Array<{ label: string; value: DatePreset }> = [
  { label: "Rằm hằng tháng", value: { title: "Rằm", kind: "OTHER", calendar: "LUNAR", repeatRule: "MONTHLY", day: 15, remindDays: [1] } },
  { label: "Mùng 1 hằng tháng", value: { title: "Mùng 1", kind: "OTHER", calendar: "LUNAR", repeatRule: "MONTHLY", day: 1, remindDays: [1] } },
  { label: "Hạn bảo hiểm xe", value: { title: "Hạn bảo hiểm xe", kind: "DOCUMENT" } },
  { label: "Hạn bằng lái, hộ chiếu", value: { title: "Hạn hộ chiếu", kind: "DOCUMENT", remindDays: [30, 14, 0] } },
];

export default function ImportantDatesPage() {
  const client = useQueryClient();
  const confirm = useConfirm();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [kind, setKind] = useState<ImportantDateKind | "">("");
  const list = useQuery({ queryKey: ["important-dates"], queryFn: getImportantDates });
  const refresh = () => client.invalidateQueries({ queryKey: ["important-dates"] });
  const save = useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: ImportantDatePayload }) => (id ? updateImportantDate(id, payload) : createImportantDate(payload)),
    onSuccess: (saved) => {
      setEditor(null);
      void refresh();
      toast.success(saved.daysLeft >= 0 ? `Đã lưu. ${countdown(saved.daysLeft)}: ${saved.title}` : `Đã lưu ${saved.title}`);
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Không thể lưu ngày cần nhớ")),
  });
  const remove = useMutation({
    mutationFn: deleteImportantDate,
    onSuccess: () => { void refresh(); toast.success("Đã xóa"); },
    onError: (error) => toast.error(getApiErrorMessage(error, "Không thể xóa")),
  });
  const askRemove = async (item: ImportantDate) => {
    if (await confirm({ title: "Xóa ngày cần nhớ?", description: `"${item.title}" và các lần nhắc sắp tới sẽ bị xóa.`, confirmText: "Xóa", destructive: true })) remove.mutate(item.id);
  };

  const all = list.data ?? [];
  const items = kind ? all.filter((item) => item.kind === kind) : all;
  const groups: Array<[string, ImportantDate[]]> = [
    ["30 ngày tới", items.filter((item) => item.daysLeft >= 0 && item.daysLeft <= 30)],
    ["Sau đó", items.filter((item) => item.daysLeft > 30)],
    ["Đã qua", items.filter((item) => item.daysLeft < 0)],
  ];
  const usedKinds = (Object.keys(KINDS) as ImportantDateKind[]).filter((value) => all.some((item) => item.kind === value));
  const today = new Date();
  const lunar = toLunar(today);

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeader title="Ngày cần nhớ" />
        <Button onClick={() => setEditor({ item: null })}><Plus className="size-4" />Thêm ngày</Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          {usedKinds.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo loại">
              {(["", ...usedKinds] as const).map((value) => (
                <button key={value || "ALL"} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}
                  className={`min-h-10 rounded-full border px-3.5 text-xs font-semibold ${kind === value ? "border-emerald-700 bg-emerald-700 text-white" : "bg-background text-muted-foreground"}`}>
                  {value ? KINDS[value].label : "Tất cả"}
                </button>
              ))}
            </div>
          )}
          {list.isLoading ? <TableLoading rows={4} rowClassName="h-20 rounded-2xl" label="Đang tải ngày cần nhớ" />
            : list.isError ? <ErrorState title="Không tải được ngày cần nhớ" message={getApiErrorMessage(list.error, "Vui lòng thử lại.")} onRetry={() => void list.refetch()} retrying={list.isFetching} />
            : all.length === 0 ? (
              <EmptyState kind="calendar" title="Chưa có ngày nào" description="Lưu sinh nhật, ngày giỗ theo âm lịch, hạn giấy tờ. Bạn sẽ được nhắc trước."
                actionLabel="Thêm ngày đầu tiên" onAction={() => setEditor({ item: null })} />
            ) : groups.map(([label, rows]) => rows.length > 0 && (
              <section key={label} aria-label={label} className="space-y-2">
                <h2 className="text-sm font-semibold text-muted-foreground">{label}</h2>
                <ul className="space-y-2">
                  {rows.map((item) => <DateRow key={item.id} item={item} onEdit={() => setEditor({ item })} onRemove={() => void askRemove(item)} />)}
                </ul>
              </section>
            ))}
          <section aria-label="Thêm nhanh" className="space-y-2">
            <h2 className="text-sm font-semibold text-muted-foreground">Thêm nhanh</h2>
            <div className="flex flex-wrap gap-2">
              {presets.map(({ label, value }) => <Button key={label} variant="outline" size="sm" className="min-h-10" onClick={() => setEditor({ item: null, preset: value })}><Plus className="size-3.5" />{label}</Button>)}
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardContent className="text-center">
              <p className="text-sm text-muted-foreground">Hôm nay {formatDate(today)}</p>
              <p className="mt-1 text-3xl font-bold">{lunarText(lunar)}</p>
              <p className="text-sm text-muted-foreground">âm lịch, năm {lunarYearName(lunar.year)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Ngày lễ sắp tới</CardTitle></CardHeader>
            <CardContent>
              <ul className="divide-y text-sm">
                {upcomingHolidays(today, 5).map((holiday) => (
                  <li key={holiday.name} className="flex items-center justify-between gap-3 py-2.5">
                    <span><span className="block font-medium">{holiday.name}</span><span className="text-xs text-muted-foreground">{formatDate(holiday.date)}</span></span>
                    <span className="shrink-0 text-xs text-muted-foreground">{countdown(holiday.daysLeft)}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <LunarConverter />
        </aside>
      </div>

      {editor && (
        <ImportantDateDialog key={editor.item?.id ?? editor.preset?.title ?? "new"} item={editor.item} preset={editor.preset} pending={save.isPending}
          onClose={() => setEditor(null)} onSave={(payload) => save.mutate({ id: editor.item?.id, payload })} />
      )}
    </div>
  );
}

function DateRow({ item, onEdit, onRemove }: { item: ImportantDate; onEdit: () => void; onRemove: () => void }) {
  const { icon: Icon, tone, label } = KINDS[item.kind];
  const soon = item.daysLeft >= 0 && item.daysLeft <= 7;
  const years = yearsText(item.kind, item.years);
  return (
    <li className="flex items-start gap-3 rounded-2xl border bg-card p-3 sm:p-4">
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${tone}`} title={label}><Icon className="size-5" aria-label={label} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="font-semibold break-words">{item.title}</h3>
          <Badge variant={soon ? "default" : "secondary"}>{countdown(item.daysLeft)}</Badge>
        </div>
        <p className="mt-0.5 text-sm">{solarAndLunar(item.nextDate)}{years && `, ${years}`}</p>
        <p className="text-xs text-muted-foreground">
          {ruleText(item)}{" · "}{item.remindDays.length ? `Nhắc: ${item.remindDays.map((day) => remindLabel(day).toLowerCase()).join(", ")}` : <><BellOff className="mr-0.5 inline size-3" />Không nhắc</>}
        </p>
        {item.note && <p className="mt-1 text-sm break-words text-muted-foreground">{item.note}</p>}
      </div>
      <div className="flex shrink-0">
        <Button variant="ghost" size="icon" aria-label={`Sửa ${item.title}`} onClick={onEdit}><Pencil className="size-4" /></Button>
        <Button variant="ghost" size="icon" className="text-red-700" aria-label={`Xóa ${item.title}`} onClick={onRemove}><Trash2 className="size-4" /></Button>
      </div>
    </li>
  );
}
