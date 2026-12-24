import { useQuery } from "@tanstack/react-query";
import { Check, Pill } from "lucide-react";
import { getMedicineDoses } from "@/api/medicine.api";
import { Button } from "@/components/ui/button";
import { quantity } from "@/features/medicine/medicine-labels";
import { useRecordDose } from "@/features/medicine/useRecordDose";
import { vietnamToday } from "@/lib/vietnam-time";
import TodaySection from "./TodaySection";

/** Doses still open today. Stays out of the way when nothing is planned or everything is recorded. */
export default function TodayMedicinesSection() {
  const today = vietnamToday();
  const doses = useQuery({ queryKey: ["medicines", "doses", today], queryFn: () => getMedicineDoses(today, today) });
  const record = useRecordDose();
  const all = doses.data ?? [];
  const open = all.filter((dose) => !dose.status);
  if (open.length === 0) return null;
  return (
    <TodaySection id="today-medicines" title="Thuốc hôm nay" icon={Pill} iconClassName="bg-sky-100 text-sky-800" state="ready"
      meta={<span>{all.length - open.length}/{all.length} cữ</span>} link={{ to: "/medicines", label: "Tất cả" }}>
      <ul className="grid grid-cols-1 gap-1.5">
        {open.slice(0, 5).map((dose) => (
          <li key={`${dose.medicineId}-${dose.time}`} className="flex min-h-12 items-center gap-3 rounded-xl border px-3 py-1.5">
            <span className={`shrink-0 text-sm font-semibold tabular-nums ${dose.late ? "text-red-700" : ""}`}>{dose.time}</span>
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{dose.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{quantity(dose.amount, dose.unit)}{dose.late && ", đã qua giờ"}</span></span>
            <Button size="sm" variant="outline" className="min-h-10" disabled={record.isPending} aria-label={`Đã uống ${dose.name} cữ ${dose.time}`} onClick={() => record.mutate([{ ...dose, status: "TAKEN" }])}><Check className="size-4" />Đã uống</Button>
          </li>
        ))}
      </ul>
    </TodaySection>
  );
}
