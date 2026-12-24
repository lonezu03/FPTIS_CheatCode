import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate, toLocalDateInput } from "@/lib/format";
import { lunarText, lunarYearName, toLunar, toSolar } from "@/lib/lunar";
import { localDate } from "./date-labels";

/** Two independent converters: solar → lunar and lunar → solar. */
export default function LunarConverter() {
  const today = toLunar(new Date());
  const [solar, setSolar] = useState(toLocalDateInput());
  const [lunar, setLunar] = useState({ day: String(today.day), month: String(today.month), year: String(today.year) });
  const solarDate = /^\d{4}-\d{2}-\d{2}$/.test(solar) ? localDate(solar) : null;
  const fromSolar = solarDate && inRange(solarDate.getFullYear()) ? toLunar(solarDate) : null;
  const [day, month, year] = [Number(lunar.day), Number(lunar.month), Number(lunar.year)];
  const valid = Number.isInteger(day) && day >= 1 && day <= 30 && Number.isInteger(month) && month >= 1 && month <= 12 && Number.isInteger(year) && inRange(year);
  const toDate = valid ? toSolar(day, month, year) : null;
  const shortMonth = toDate && toLunar(toDate).day !== day;

  return (
    <Card>
      <CardHeader><CardTitle>Đổi ngày âm – dương</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="convert-solar">Dương lịch</Label>
          <Input id="convert-solar" type="date" value={solar} onChange={(event) => setSolar(event.target.value)} />
          <p className="text-sm" aria-live="polite">{fromSolar ? <><strong>{lunarText(fromSolar)}</strong> âm lịch, năm {lunarYearName(fromSolar.year)}</> : "Chọn ngày từ năm 1900 đến 2100."}</p>
        </div>
        <fieldset className="space-y-2 border-t pt-4">
          <legend className="sr-only">Âm lịch sang dương lịch</legend>
          <p className="text-sm font-medium">Âm lịch</p>
          <div className="grid grid-cols-3 gap-2">
            {([["day", "Ngày âm"], ["month", "Tháng âm"], ["year", "Năm âm"]] as const).map(([key, label]) => (
              <Input key={key} type="number" inputMode="numeric" aria-label={label} title={label} value={lunar[key]} onChange={(event) => setLunar({ ...lunar, [key]: event.target.value })} />
            ))}
          </div>
          <p className="text-sm" aria-live="polite">{toDate ? <><strong>{formatDate(toDate)}</strong> dương lịch{shortMonth && " (tháng này chỉ có 29 ngày)"}</> : "Nhập ngày 1–30, tháng 1–12, năm 1900–2100."}</p>
        </fieldset>
      </CardContent>
    </Card>
  );
}

const inRange = (year: number) => year >= 1900 && year <= 2100;
