import { useState } from "react";
import { Plus, X } from "lucide-react";
import type { Medicine, MedicinePayload, WeekDay } from "@/api/medicine.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import SimpleDialog from "@/features/finance/SimpleDialog";
import { vietnamToday } from "@/lib/vietnam-time";
import { WEEK_DAYS } from "./medicine-labels";

const ALL_DAYS = WEEK_DAYS.map(([value]) => value);
const UNITS = ["viên", "gói", "ml", "muỗng", "giọt", "ống", "lần xịt"];
const NEXT_TIMES = ["08:00", "20:00", "12:00", "17:00", "22:00", "06:00", "10:00", "15:00"];
const pill = (selected: boolean) => `min-h-10 rounded-full border px-3 text-xs font-semibold ${selected ? "border-emerald-700 bg-emerald-700 text-white" : "bg-background text-muted-foreground"}`;

export default function MedicineDialog({ item, pending, onClose, onSave }: {
  item: Medicine | null;
  pending: boolean;
  onClose: () => void;
  onSave: (payload: MedicinePayload) => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [amount, setAmount] = useState(String(item?.amount ?? 1));
  const [unit, setUnit] = useState(item?.unit ?? "viên");
  const [scheduled, setScheduled] = useState(!item || item.times.length > 0);
  const [times, setTimes] = useState(item?.times.length ? item.times : ["08:00"]);
  const [days, setDays] = useState<WeekDay[]>(item?.daysOfWeek.length ? item.daysOfWeek : ALL_DAYS);
  const [startDate, setStartDate] = useState(item?.startDate ?? vietnamToday());
  const [endDate, setEndDate] = useState(item?.endDate ?? "");
  const [stock, setStock] = useState(item?.stock == null ? "" : String(item.stock));
  const [note, setNote] = useState(item?.note ?? "");
  const [reminderEnabled, setReminderEnabled] = useState(item?.reminderEnabled ?? true);

  const chosenTimes = [...new Set(times.filter(Boolean))].sort();
  const error = !(Number(amount) > 0) ? "Lượng mỗi lần phải lớn hơn 0."
    : !unit.trim() ? "Nhập đơn vị."
    : scheduled && chosenTimes.length === 0 ? "Chọn ít nhất một giờ uống."
    : scheduled && days.length === 0 ? "Chọn ít nhất một ngày trong tuần."
    : !startDate ? "Chọn ngày bắt đầu."
    : endDate && endDate < startDate ? "Ngày kết thúc phải từ ngày bắt đầu trở đi."
    : stock && !(Number(stock) >= 0) ? "Số còn lại không được âm." : "";

  return (
    <SimpleDialog formId="medicine-form" title={item ? "Sửa thuốc" : "Thêm thuốc"} submit="Lưu" pending={pending} disabled={!name.trim() || Boolean(error)}
      onOpenChange={(open) => { if (!open && !pending) onClose(); }}
      onSubmit={() => onSave({
        name: name.trim(), amount: Number(amount), unit: unit.trim(), times: scheduled ? chosenTimes : [], daysOfWeek: scheduled ? days : [],
        startDate, endDate: endDate || null, stock: stock === "" ? null : Number(stock), note: note.trim() || null, reminderEnabled: scheduled && reminderEnabled,
      })}>
      <div className="space-y-1.5">
        <Label htmlFor="medicine-name">Tên thuốc hoặc vitamin</Label>
        <Input id="medicine-name" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} placeholder="Ví dụ: Vitamin D3" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="medicine-amount">Mỗi lần uống</Label>
          <Input id="medicine-amount" type="number" inputMode="decimal" min={0.01} max={9999} step="any" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="medicine-unit">Đơn vị</Label>
          <Input id="medicine-unit" list="medicine-units" maxLength={20} value={unit} onChange={(event) => setUnit(event.target.value)} />
          <datalist id="medicine-units">{UNITS.map((value) => <option key={value} value={value} />)}</datalist>
        </div>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Cách uống">
        <button type="button" aria-pressed={scheduled} className={pill(scheduled)} onClick={() => setScheduled(true)}>Theo giờ</button>
        <button type="button" aria-pressed={!scheduled} className={pill(!scheduled)} onClick={() => setScheduled(false)}>Khi cần</button>
      </div>
      {scheduled && <>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Giờ uống</legend>
          <div className="flex flex-wrap items-center gap-2">
            {times.map((time, index) => (
              <span key={index} className="flex items-center">
                <Input type="time" className="w-32" aria-label={`Giờ uống ${index + 1}`} value={time} onChange={(event) => setTimes(times.map((current, at) => (at === index ? event.target.value : current)))} />
                {times.length > 1 && <Button type="button" variant="ghost" size="icon" aria-label={`Bỏ giờ ${time || index + 1}`} onClick={() => setTimes(times.filter((_, at) => at !== index))}><X className="size-4" /></Button>}
              </span>
            ))}
            {times.length < 8 && <Button type="button" variant="outline" size="sm" className="min-h-10" onClick={() => setTimes([...times, NEXT_TIMES.find((time) => !times.includes(time)) ?? ""])}><Plus className="size-3.5" />Thêm giờ</Button>}
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Các ngày trong tuần</legend>
          <div className="flex flex-wrap gap-2">
            {WEEK_DAYS.map(([value, label]) => <button key={value} type="button" aria-pressed={days.includes(value)} className={pill(days.includes(value))} onClick={() => setDays(days.includes(value) ? days.filter((day) => day !== value) : [...days, value])}>{label}</button>)}
          </div>
        </fieldset>
      </>}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="medicine-start">Bắt đầu</Label>
          <Input id="medicine-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="medicine-end">Kết thúc (tùy chọn)</Label>
          <Input id="medicine-end" type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="medicine-stock">Số {unit.trim() || "thuốc"} còn lại (tùy chọn)</Label>
          <Input id="medicine-stock" type="number" inputMode="decimal" min={0} max={99999} step="any" value={stock} onChange={(event) => setStock(event.target.value)} placeholder="Tự trừ khi uống" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="medicine-note">Ghi chú</Label>
        <Input id="medicine-note" value={note} maxLength={300} onChange={(event) => setNote(event.target.value)} placeholder="Ví dụ: uống sau ăn" />
      </div>
      {scheduled && <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-emerald-700" checked={reminderEnabled} onChange={(event) => setReminderEnabled(event.target.checked)} />Nhắc khi đến giờ uống</label>}
      {name.trim() && error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </SimpleDialog>
  );
}
