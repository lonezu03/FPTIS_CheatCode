import { useQuery } from "@tanstack/react-query";
import { CalendarHeart } from "lucide-react";
import { Link } from "react-router-dom";
import { getImportantDates } from "@/api/important-date.api";
import { countdown, KINDS, solarAndLunar, yearsText } from "@/features/dates/date-labels";
import TodaySection from "./TodaySection";

/** Dates of the next seven days. Stays out of the way when there are none. */
export default function TodayDatesSection() {
  const list = useQuery({ queryKey: ["important-dates"], queryFn: getImportantDates });
  const soon = (list.data ?? []).filter((item) => item.daysLeft >= 0 && item.daysLeft <= 7);
  if (soon.length === 0) return null;
  return (
    <TodaySection id="today-dates" title="Ngày cần nhớ" icon={CalendarHeart} iconClassName="bg-pink-100 text-pink-800" state="ready" link={{ to: "/important-dates", label: "Tất cả" }}>
      <ul className="grid grid-cols-1 gap-1.5">
        {soon.slice(0, 5).map((item) => {
          const { icon: Icon } = KINDS[item.kind];
          return (
            <li key={item.id}>
              <Link to="/important-dates" className="flex min-h-12 items-center gap-3 rounded-xl border px-3 py-1.5 hover:bg-muted/50">
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{item.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{[solarAndLunar(item.nextDate), yearsText(item.kind, item.years)].filter(Boolean).join(", ")}</span></span>
                <span className="shrink-0 text-xs font-semibold text-emerald-700">{countdown(item.daysLeft)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </TodaySection>
  );
}
