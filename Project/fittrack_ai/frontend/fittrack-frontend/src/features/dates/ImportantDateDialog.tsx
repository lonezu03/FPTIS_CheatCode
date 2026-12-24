import { useState } from "react";
import type { ImportantDate, ImportantDateKind, ImportantDatePayload } from "@/api/important-date.api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import SimpleDialog from "@/features/finance/SimpleDialog";
import { formatDate } from "@/lib/format";
import { toLunar, toSolar } from "@/lib/lunar";
import { KINDS, remindLabel } from "./date-labels";

export type DatePreset = Partial<ImportantDatePayload>;

const REMIND_OPTIONS = [0, 1, 3, 7, 14, 30];
const selectClass = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm";
/** Starting values that fit each kind; the user can still change all of them. */
const KIND_DEFAULTS: Record<ImportantDateKind, Pick<ImportantDatePayload, "calendar" | "repeatRule" | "remindDays">> = {
  BIRTHDAY: { calendar: "SOLAR", repeatRule: "YEARLY", remindDays: [7, 1, 0] },
  ANNIVERSARY: { calendar: "SOLAR", repeatRule: "YEARLY", remindDays: [7, 1, 0] },
  MEMORIAL: { calendar: "LUNAR", repeatRule: "YEARLY", remindDays: [7, 1] },
  DOCUMENT: { calendar: "SOLAR", repeatRule: "NONE", remindDays: [30, 7, 0] },
  OTHER: { calendar: "SOLAR", repeatRule: "YEARLY", remindDays: [1, 0] },
};

export default function ImportantDateDialog({ item, preset, pending, onClose, onSave }: {
  item: ImportantDate | null;
  preset?: DatePreset;
  pending: boolean;
  onClose: () => void;
  onSave: (payload: ImportantDatePayload) => void;
}) {
  const start = item ?? preset;
  const kindDefaults = KIND_DEFAULTS[start?.kind ?? "BIRTHDAY"];
  const [title, setTitle] = useState(start?.title ?? "");
  const [kind, setKind] = useState<ImportantDateKind>(start?.kind ?? "BIRTHDAY");
  const [calendar, setCalendar] = useState(start?.calendar ?? kindDefaults.calendar);
  const [repeatRule, setRepeatRule] = useState(start?.repeatRule ?? kindDefaults.repeatRule);
  const [day, setDay] = useState(start?.day ? String(start.day) : "");
  const [month, setMonth] = useState(start?.month ? String(start.month) : "");
  const [year, setYear] = useState(start?.year ? String(start.year) : "");
  const [remindDays, setRemindDays] = useState(start?.remindDays ?? kindDefaults.remindDays);
  const [note, setNote] = useState(start?.note ?? "");

  const changeKind = (next: ImportantDateKind) => {
    setKind(next);
    if (item) return;
    setCalendar(KIND_DEFAULTS[next].calendar);
    setRepeatRule(KIND_DEFAULTS[next].repeatRule);
    setRemindDays(KIND_DEFAULTS[next].remindDays);
  };

  const monthly = repeatRule === "MONTHLY";
  const dayNumber = Number(day);
  const monthNumber = monthly ? null : Number(month);
  const yearNumber = monthly || !year ? null : Number(year);
  const error = problem({ calendar, repeatRule, day: dayNumber, month: monthNumber, year: yearNumber });
  const preview = !error && !monthly ? previewText(calendar, dayNumber, monthNumber!, yearNumber, repeatRule === "NONE") : "";
  // Days outside the usual choices (saved elsewhere) stay visible and selected.
  const remindOptions = [...new Set([...REMIND_OPTIONS, ...remindDays])].sort((a, b) => a - b);

  return (
    <SimpleDialog formId="important-date-form" title={item ? "Sửa ngày cần nhớ" : "Thêm ngày cần nhớ"} submit="Lưu" pending={pending}
      disabled={!title.trim() || Boolean(error)} onOpenChange={(open) => { if (!open && !pending) onClose(); }}
      onSubmit={() => onSave({ title: title.trim(), kind, calendar, repeatRule, day: dayNumber, month: monthNumber, year: yearNumber, remindDays, note: note.trim() || null })}>
      <div className="space-y-1.5">
        <Label htmlFor="date-title">Tên</Label>
        <Input id="date-title" value={title} maxLength={180} onChange={(event) => setTitle(event.target.value)} placeholder="Ví dụ: Sinh nhật mẹ" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="date-kind">Loại</Label>
          <select id="date-kind" className={selectClass} value={kind} onChange={(event) => changeKind(event.target.value as ImportantDateKind)}>
            {Object.entries(KINDS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="date-calendar">Lịch</Label>
          <select id="date-calendar" className={selectClass} value={calendar} onChange={(event) => setCalendar(event.target.value as typeof calendar)}>
            <option value="SOLAR">Dương lịch</option>
            <option value="LUNAR">Âm lịch</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="date-repeat">Lặp lại</Label>
          <select id="date-repeat" className={selectClass} value={repeatRule} onChange={(event) => setRepeatRule(event.target.value as typeof repeatRule)}>
            <option value="YEARLY">Hằng năm</option>
            <option value="MONTHLY">Hằng tháng</option>
            <option value="NONE">Một lần</option>
          </select>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="date-day">Ngày</Label>
          <Input id="date-day" type="number" inputMode="numeric" min={1} max={calendar === "LUNAR" ? 30 : 31} value={day} onChange={(event) => setDay(event.target.value)} />
        </div>
        {!monthly && <>
          <div className="space-y-1.5">
            <Label htmlFor="date-month">Tháng</Label>
            <Input id="date-month" type="number" inputMode="numeric" min={1} max={12} value={month} onChange={(event) => setMonth(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="date-year">{repeatRule === "NONE" ? "Năm" : "Năm gốc"}</Label>
            <Input id="date-year" type="number" inputMode="numeric" min={1900} max={2100} value={year} onChange={(event) => setYear(event.target.value)} placeholder={repeatRule === "NONE" ? "" : "Tùy chọn"} />
          </div>
        </>}
      </div>
      {(day || month) && error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {preview && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{preview}</p>}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Nhắc lúc 7:00</legend>
        <div className="flex flex-wrap gap-2">
          {remindOptions.map((value) => {
            const selected = remindDays.includes(value);
            return (
              <button key={value} type="button" aria-pressed={selected}
                onClick={() => setRemindDays(selected ? remindDays.filter((current) => current !== value) : [...remindDays, value])}
                className={`min-h-10 rounded-full border px-3 text-xs font-semibold ${selected ? "border-emerald-700 bg-emerald-700 text-white" : "bg-background text-muted-foreground"}`}>
                {remindLabel(value)}
              </button>
            );
          })}
        </div>
        {remindDays.length === 0 && <p className="text-xs text-muted-foreground">Không nhắc, chỉ hiện trong danh sách và trên lịch.</p>}
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="date-note">Ghi chú</Label>
        <Input id="date-note" value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} placeholder="Ví dụ: quà mẹ thích, nơi gia hạn" />
      </div>
    </SimpleDialog>
  );
}

function problem({ calendar, repeatRule, day, month, year }: Pick<ImportantDatePayload, "calendar" | "repeatRule" | "day" | "month" | "year">) {
  const lunar = calendar === "LUNAR";
  if (!Number.isInteger(day) || day < 1 || day > (lunar ? 30 : 31)) return `Ngày từ 1 đến ${lunar ? 30 : 31}.`;
  if (repeatRule === "MONTHLY") return "";
  if (!month || !Number.isInteger(month) || month > 12 || month < 1) return "Tháng từ 1 đến 12.";
  if (year != null && (!Number.isInteger(year) || year < 1900 || year > 2100)) return "Năm từ 1900 đến 2100.";
  if (repeatRule === "NONE" && year == null) return "Nhập năm cho ngày chỉ diễn ra một lần.";
  if (!lunar && day > new Date(year ?? 2024, month, 0).getDate()) return `Tháng ${month} không có ngày ${day}.`;
  return "";
}

/** The other calendar's date, so a typing mistake is seen before saving. */
function previewText(calendar: "SOLAR" | "LUNAR", day: number, month: number, year: number | null, once: boolean) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (calendar === "SOLAR") {
    if (!year) return "";
    const lunar = toLunar(new Date(year, month - 1, day));
    return `${day}/${month}/${year} là ngày ${lunar.day}/${lunar.month}${lunar.leap ? " nhuận" : ""}/${lunar.year} âm lịch.`;
  }
  const lunarYear = once && year ? year : toLunar(today).year;
  let date = toSolar(day, month, lunarYear);
  if (!once && date < today) date = toSolar(day, month, lunarYear + 1);
  return `${once ? "Dương lịch" : "Lần tới"}: ${formatDate(date)}.`;
}
