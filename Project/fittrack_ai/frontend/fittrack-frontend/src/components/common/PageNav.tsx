import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Previous / next control for short lists. `page` starts at 0.
 * Renders nothing while everything fits on one page, so empty lists never show "1/1".
 */
export default function PageNav({ page, pages, onChange, busy = false, label = "Trang", className }: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
  busy?: boolean;
  /** Names what is being paged for screen readers, e.g. "Trang lịch sử". */
  label?: string;
  className?: string;
}) {
  if (page === 0 && pages <= 1) return null;
  return (
    <nav aria-label={label} className={cn("flex items-center gap-2 text-sm", className)}>
      <Button type="button" variant="outline" aria-label={`${label} trước`} disabled={busy || page === 0} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="size-4" />Trước
      </Button>
      <span className="min-w-14 text-center text-muted-foreground" aria-live="polite">{page + 1}/{Math.max(page + 1, pages)}</span>
      <Button type="button" variant="outline" aria-label={`${label} sau`} disabled={busy || page + 1 >= pages} onClick={() => onChange(page + 1)}>
        Sau<ChevronRight className="size-4" />
      </Button>
    </nav>
  );
}
