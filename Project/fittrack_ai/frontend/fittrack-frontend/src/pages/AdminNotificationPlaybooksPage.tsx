import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Pencil, Plus, Shuffle, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";

import {
  createNotificationPlaybook,
  deleteNotificationPlaybook,
  getNotificationPlaybooks,
  updateNotificationPlaybook,
  type NotificationPlaybook,
  type NotificationPlaybookPayload,
} from "@/api/notification-playbook.api";
import { getAdminUsers } from "@/api/admin-user.api";
import { getApiErrorMessage } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import RecipientPicker from "@/components/admin/RecipientPicker";
import { useConfirm } from "@/components/common/ConfirmDialog";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import TableLoading from "@/components/common/TableLoading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const days = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;
const dayLabels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
type RecipientMode = "ALL_ACTIVE" | "SELECTED";

export default function AdminNotificationPlaybooksPage() {
  const client = useQueryClient();
  const confirm = useConfirm();
  const playbooksQuery = useQuery({ queryKey: ["notification-playbooks"], queryFn: getNotificationPlaybooks });
  const usersQuery = useQuery({ queryKey: ["admin-users", "notification"], queryFn: () => getAdminUsers() });
  const [name, setName] = useState("");
  const [category, setCategory] = useState<NotificationPlaybook["category"]>("WELLNESS");
  const [mode, setMode] = useState<NotificationPlaybook["mode"]>("RANDOM");
  const [triggerTime, setTriggerTime] = useState("21:30");
  const [selectedDays, setSelectedDays] = useState<string[]>([...days]);
  const [messages, setMessages] = useState("Chúc bạn ngủ ngon và phục hồi thật tốt.\nHôm nay bạn đã cố gắng rất nhiều, nghỉ ngơi nhé.");
  const [conditionType, setConditionType] = useState<NotificationPlaybook["conditionType"]>("ANY");
  const [threshold, setThreshold] = useState("");
  const [recipientMode, setRecipientMode] = useState<RecipientMode>("ALL_ACTIVE");
  const [recipientUserIds, setRecipientUserIds] = useState<string[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const invalidate = () => void client.invalidateQueries({ queryKey: ["notification-playbooks"] });
  const add = useMutation({
    mutationFn: createNotificationPlaybook,
    onSuccess: () => {
      resetForm();
      invalidate();
      toast.success("Đã tạo kịch bản");
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Không thể tạo kịch bản")),
  });
  const save = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: NotificationPlaybookPayload }) => updateNotificationPlaybook(id, payload),
    onSuccess: () => {
      resetForm();
      invalidate();
      toast.success("Đã cập nhật kịch bản");
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Không thể cập nhật kịch bản")),
  });
  const remove = useMutation({
    mutationFn: deleteNotificationPlaybook,
    onSuccess: () => {
      invalidate();
      toast.success("Đã xóa kịch bản");
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Không thể xóa kịch bản")),
  });
  const toggle = useMutation({
    mutationFn: ({ item, enabled }: { item: NotificationPlaybook; enabled: boolean }) =>
      updateNotificationPlaybook(item.id, toPayload(item, { enabled })),
    onSuccess: invalidate,
    onError: (error) => toast.error(getApiErrorMessage(error, "Không thể cập nhật kịch bản")),
  });

  const users = usersQuery.data ?? [];
  const selectedCount = recipientMode === "ALL_ACTIVE" ? users.filter((user) => user.active).length : recipientUserIds.length;
  const createDisabled = !name.trim() || !messages.trim() || selectedDays.length === 0 || (recipientMode === "SELECTED" && recipientUserIds.length === 0) || add.isPending || save.isPending;

  const createPayload: NotificationPlaybookPayload = {
    name: name.trim(),
    category,
    mode,
    triggerTime,
    daysOfWeek: selectedDays.join(","),
    messages,
    conditionType,
    threshold: threshold ? Number(threshold) : null,
    recipientMode,
    recipientUserIds,
    enabled,
  };

  const openCreate = () => {
    resetForm();
    setFormOpen(true);
    revealForm();
  };

  const askRemove = async (item: NotificationPlaybook) => {
    const ok = await confirm({
      title: "Xóa kịch bản?",
      description: `"${item.name}" sẽ không còn tự gửi. Thông báo đã gửi trước đó vẫn được giữ.`,
      confirmText: "Xóa kịch bản",
      destructive: true,
    });
    if (ok) remove.mutate(item.id, { onSuccess: () => { if (editingId === item.id) resetForm(); } });
  };

  const beginEdit = (item: NotificationPlaybook) => {
    setFormOpen(true);
    revealForm();
    setEditingId(item.id);
    setName(item.name);
    setCategory(item.category);
    setMode(item.mode);
    setTriggerTime(item.triggerTime.slice(0, 5));
    setSelectedDays(item.daysOfWeek.split(",").filter(Boolean));
    setMessages(item.messages);
    setConditionType(item.conditionType);
    setThreshold(item.threshold == null ? "" : String(item.threshold));
    setRecipientMode(item.recipientMode);
    setRecipientUserIds(item.recipientUserIds);
    setEnabled(item.enabled);
  };

  const resetForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setName("");
    setCategory("WELLNESS");
    setMode("RANDOM");
    setTriggerTime("21:30");
    setSelectedDays([...days]);
    setMessages("Chúc bạn ngủ ngon và phục hồi thật tốt.\nHôm nay bạn đã cố gắng rất nhiều, nghỉ ngơi nhé.");
    setConditionType("ANY");
    setThreshold("");
    setRecipientMode("ALL_ACTIVE");
    setRecipientUserIds([]);
    setEnabled(true);
  };

  const submit = () => {
    if (editingId) {
      save.mutate({ id: editingId, payload: createPayload });
    } else {
      add.mutate(createPayload);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeader title="Kịch bản thông báo" />
        {!formOpen && <Button onClick={openCreate}><Plus className="size-4" /> Tạo kịch bản</Button>}
      </div>
      <div className={`grid gap-5 ${formOpen ? "xl:grid-cols-[minmax(0,1fr)_28rem]" : ""}`}>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><BellRing className="size-5 text-emerald-700" /> Kịch bản đang có</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {playbooksQuery.isLoading ? <TableLoading rows={3} rowClassName="h-24 rounded-2xl" label="Đang tải kịch bản" /> : playbooksQuery.isError ? <ErrorState title="Không tải được danh sách kịch bản." message={getApiErrorMessage(playbooksQuery.error, "Vui lòng thử lại.")} onRetry={() => void playbooksQuery.refetch()} retrying={playbooksQuery.isFetching} /> : (playbooksQuery.data ?? []).length === 0 ? <EmptyState kind="notification" title="Chưa có kịch bản nào" description="Tạo lời chúc ngủ ngon hoặc nhắc ăn uống cho mọi người." actionLabel="Tạo kịch bản đầu tiên" onAction={openCreate} /> : (playbooksQuery.data ?? []).map((item) => (
              <div key={item.id} className="rounded-2xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{item.name}</p><Badge className={item.enabled ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"}>{item.enabled ? "Đang bật" : "Tạm tắt"}</Badge>{item.mode === "RANDOM" && <Badge variant="secondary"><Shuffle className="mr-1 size-3" /> Ngẫu nhiên</Badge>}</div>
                    <p className="mt-1 text-sm text-muted-foreground">{daysLabel(item.daysOfWeek)} lúc {item.triggerTime.slice(0, 5)} · {conditionLabel(item.conditionType, item.threshold)}</p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Users className="size-3" /> {item.recipientMode === "SELECTED" ? `${item.recipientUserIds.length} người được chọn` : "Tất cả tài khoản đang hoạt động"}</p>
                    <p className="mt-2 line-clamp-2 text-sm">{item.messages.split("\n")[0]}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1"><button className="rounded-lg p-2 text-muted-foreground hover:bg-emerald-50 hover:text-emerald-700" onClick={() => beginEdit(item)} aria-label={`Sửa kịch bản ${item.name}`}><Pencil className="size-4" /></button><button className="rounded-lg px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50" onClick={() => toggle.mutate({ item, enabled: !item.enabled })}>{item.enabled ? "Tắt" : "Bật"}</button><button className="rounded-lg p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600" onClick={() => void askRemove(item)} aria-label={`Xóa kịch bản ${item.name}`}><Trash2 className="size-4" /></button></div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {formOpen && <Card id="playbook-form" className="order-first h-fit xl:order-none scroll-mt-20 border-emerald-200 bg-gradient-to-b from-emerald-50/80 to-background">
          <CardHeader><CardTitle className="flex items-center gap-2">{editingId ? <Pencil className="size-5 text-emerald-700" /> : <Plus className="size-5 text-emerald-700" />} {editingId ? "Chỉnh sửa kịch bản" : "Tạo kịch bản"}</CardTitle><Button variant="ghost" size="sm" onClick={resetForm}><X className="size-4" /> Đóng</Button></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="playbook-name">Tên kịch bản</Label><Input id="playbook-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ví dụ: Chúc ngủ ngon" /></div>
            <div className="grid grid-cols-2 gap-3"><FieldSelect label="Nhóm" value={category} onChange={(value) => setCategory(value as NotificationPlaybook["category"])} options={[["WELLNESS", "Sức khỏe"], ["MEAL", "Ăn uống"], ["SLEEP", "Giấc ngủ"], ["PRODUCTIVITY", "Hiệu suất"]]} /><FieldSelect label="Cách chọn câu" value={mode} onChange={(value) => setMode(value as NotificationPlaybook["mode"])} options={[["RANDOM", "Ngẫu nhiên"], ["FIXED", "Câu đầu tiên"]]} /></div>
            <div className="space-y-1.5"><Label>Giờ gửi</Label><Input type="time" aria-label="Giờ gửi" value={triggerTime} onChange={(event) => setTriggerTime(event.target.value)} /></div>
            <div className="space-y-1.5"><Label>Ngày trong tuần</Label><div className="grid grid-cols-7 gap-1">{days.map((day, index) => <button type="button" key={day} aria-pressed={selectedDays.includes(day)} onClick={() => setSelectedDays((current) => current.includes(day) ? current.filter((value) => value !== day) : [...current, day])} className={`rounded-lg py-2 text-xs font-semibold ${selectedDays.includes(day) ? "bg-emerald-700 text-white" : "bg-muted text-muted-foreground"}`}>{dayLabels[index]}</button>)}</div></div>
            <FieldSelect label="Điều kiện theo thống kê" value={conditionType} onChange={(value) => setConditionType(value as NotificationPlaybook["conditionType"])} options={[["ANY", "Luôn gửi"], ["NO_MEAL", "Chưa ghi bữa nào"], ["MEALS_LT", "Số bữa ít hơn ngưỡng"], ["PROTEIN_GT", "Đạm vượt ngưỡng (g)"]]} />
            {conditionType !== "ANY" && conditionType !== "NO_MEAL" && <div className="space-y-1.5"><Label>Ngưỡng</Label><Input type="number" min={0} aria-label="Ngưỡng" value={threshold} onChange={(event) => setThreshold(event.target.value)} placeholder="Ví dụ: 2 hoặc 180" /></div>}
            <div className="space-y-1.5"><Label>Người nhận</Label><select aria-label="Người nhận" value={recipientMode} onChange={(event) => setRecipientMode(event.target.value as RecipientMode)} className="h-10 w-full rounded-lg border border-input bg-background px-2 text-sm"><option value="ALL_ACTIVE">Tất cả tài khoản đang hoạt động</option><option value="SELECTED">Chỉ người được chọn</option></select><p className="text-xs text-muted-foreground">Đang chọn {selectedCount} người nhận.</p></div>
            {recipientMode === "SELECTED" && (usersQuery.isLoading ? <TableLoading rows={3} rowClassName="h-10" label="Đang tải tài khoản" /> : <RecipientPicker users={users} value={recipientUserIds} onChange={setRecipientUserIds} />)}
            <div className="space-y-1.5"><Label>Các câu thông báo (mỗi câu một dòng)</Label><textarea aria-label="Các câu thông báo (mỗi câu một dòng)" value={messages} onChange={(event) => setMessages(event.target.value)} rows={5} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" /></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} className="size-4 accent-emerald-700" /> Kịch bản đang bật</label>
            <Button className="w-full" disabled={createDisabled} onClick={submit}>{add.isPending || save.isPending ? "Đang lưu..." : editingId ? "Lưu thay đổi" : "Lưu kịch bản"}</Button>
          </CardContent>
        </Card>}
      </div>
    </div>
  );
}

/** The form opens above the list, so bring it into view on phones. */
function revealForm() {
  window.setTimeout(() => {
    document.getElementById("playbook-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById("playbook-name")?.focus({ preventScroll: true });
  }, 0);
}

function daysLabel(value: string) {
  const chosen = days.flatMap((day, index) => value.includes(day) ? [dayLabels[index]] : []);
  return chosen.length === days.length ? "Mỗi ngày" : chosen.join(", ");
}

function FieldSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: string[][] }) {
  return <div className="space-y-1.5"><Label>{label}</Label><select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-full rounded-lg border border-input bg-background px-2 text-sm">{options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}</select></div>;
}

function toPayload(item: NotificationPlaybook, override: Partial<NotificationPlaybookPayload> = {}): NotificationPlaybookPayload {
  return { name: item.name, category: item.category, mode: item.mode, triggerTime: item.triggerTime, daysOfWeek: item.daysOfWeek, messages: item.messages, conditionType: item.conditionType, threshold: item.threshold, recipientMode: item.recipientMode, recipientUserIds: item.recipientUserIds, enabled: item.enabled, ...override };
}

function conditionLabel(type: NotificationPlaybook["conditionType"], threshold: number | null) {
  return type === "ANY" ? "mọi ngày" : type === "NO_MEAL" ? "chưa ghi bữa" : type === "MEALS_LT" ? `dưới ${threshold ?? 0} bữa` : `đạm trên ${threshold ?? 0}g`;
}
