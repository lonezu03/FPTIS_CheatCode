import { ArrowRight, Bell, Building2, Check, CircleCheck, DoorOpen, Landmark, Send } from "lucide-react";
import type { Bank } from "@/api/rentals.api";
import { Button } from "@/components/ui/button";
import { formatCurrency as money, formatDateTime, formatShortDate } from "@/lib/format";
import { shiftDay } from "@/lib/vietnam-time";
import { availableLeases, can, monthLabel, panel, pending, statuses, type RentalActions, type Tab } from "./rental-logic";

export function PaymentDetails({ bank }: { bank: Bank | null }) {
  if (!bank || !(bank.bankName || bank.accountName || bank.accountNumber || bank.qrUrl)) {
    return <p className="text-sm text-muted-foreground">Chưa có thông tin nhận tiền.</p>;
  }
  return (
    <div className="space-y-1 text-sm wrap-anywhere">
      <p className="font-medium">{bank.bankName} {bank.accountNumber}</p>
      <p>{bank.accountName}</p>
      {bank.qrUrl?.toLowerCase().startsWith("https://") && <a href={bank.qrUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">Mở mã QR chuyển khoản</a>}
    </div>
  );
}

export default function RentalOverview({ data, go, open, save }: RentalActions) {
  const renter = data.property.role === "TENANT";
  const trackMoney = renter || can(data, "invoices") || can(data, "payments");
  const trackRooms = can(data, "rooms") || can(data, "contracts");
  const current = data.invoices.filter(b => b.month === data.month);
  const total = current.reduce((sum, b) => sum + b.total, 0);
  const paid = current.reduce((sum, b) => sum + b.paid, 0);
  const occupied = data.rooms.filter(r => r.status === "OCCUPIED").length;
  const vacant = data.rooms.filter(r => r.status === "VACANT").length;
  const tasks: Array<[number, string, Tab]> = [];
  if (can(data, "payments") || renter) tasks.push([data.invoices.flatMap(pending).length, "yêu cầu thanh toán chờ duyệt", "billing"]);
  if (trackMoney) {
    tasks.push([data.invoices.filter(b => b.status === "OVERDUE").length, "hóa đơn quá hạn", "billing"]);
    tasks.push([data.invoices.filter(b => b.balance > 0 && b.dueDate && b.dueDate >= data.today && b.dueDate <= shiftDay(data.today, 3)).length, "hóa đơn đến hạn trong 3 ngày", "billing"]);
    tasks.push([data.invoices.filter(b => b.month !== data.month && b.balance > 0).length, "hóa đơn còn nợ ở kỳ khác", "billing"]);
  }
  if (can(data, "readings")) {
    const recorded = new Set(data.readings.filter(r => r.month === data.month).map(r => r.roomId));
    tasks.push([data.rooms.filter(r => r.status !== "MAINTENANCE" && !recorded.has(r.id)).length, "phòng chưa ghi điện nước", "meters"]);
  }
  if (can(data, "invoices")) tasks.push([new Set(availableLeases(data).map(c => c.roomId)).size, "phòng có thể lập hóa đơn", "billing"]);
  if (can(data, "contracts")) tasks.push([data.contracts.filter(c => c.status === "ACTIVE" && c.endDate && c.endDate <= shiftDay(data.today, 30)).length, "hợp đồng sắp hết hạn trong 30 ngày", "leases"]);
  const actionable = tasks.filter(([count]) => count > 0);

  return (
    <div className="space-y-4">
      <div className={"grid gap-4 " + (trackMoney && (trackRooms || renter) ? "lg:grid-cols-[1.2fr_1fr]" : "")}>
        {trackMoney && (
          <section className="relative flex min-w-0 flex-col justify-between gap-5 overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-800 to-teal-950 p-5 text-white shadow-sm sm:p-6">
            <Building2 aria-hidden className="absolute -right-4 -bottom-5 size-40 -rotate-6 opacity-[.08]" strokeWidth={1.5} />
            <div className="relative">
              <div className="flex items-center justify-between gap-2 text-sm font-medium text-emerald-100">
                <span>{renter ? "Còn phải trả" : "Còn phải thu"} · {monthLabel(data.month)}</span>
                <button type="button" onClick={() => go("billing")} className="flex items-center gap-1 text-white hover:underline">Hóa đơn <ArrowRight className="size-4" /></button>
              </div>
              <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">{money(total - paid)}</p>
            </div>
            <div className="relative space-y-2">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-emerald-300" style={{ width: (total ? paid / total * 100 : 0) + "%" }} /></div>
              <div className="flex flex-wrap justify-between gap-1 text-sm text-emerald-50">
                <span>{renter ? "Đã trả" : "Đã thu"} {money(paid)}</span><span>Tổng {money(total)}</span>
              </div>
            </div>
          </section>
        )}
        {trackRooms && (
          <section className={panel + " flex flex-col justify-between gap-4"}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Phòng hôm nay</h2>
              <Button size="sm" variant="outline" onClick={() => go("leases")}>Xem danh sách<ArrowRight /></Button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([[occupied, "Đang thuê"], [vacant, "Trống"], [data.rooms.length - vacant - occupied, "Bảo trì"]] as const).map(([value, label]) => (
                <div key={label} className="rounded-xl bg-muted/70 px-2.5 py-3 sm:px-4">
                  <p className="text-2xl font-semibold tabular-nums">{value}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>
          </section>
        )}
        {renter && <section className={panel + " space-y-3"}>
          <h2 className="flex items-center gap-2 font-semibold"><Landmark className="size-4 text-primary" />Thông tin nhận tiền</h2>
          <PaymentDetails bank={data.bank} />
          <p className="text-xs leading-5 text-muted-foreground">Sau khi chuyển khoản, mở hóa đơn và chọn Báo chuyển khoản để chủ trọ xác nhận.</p>
        </section>}
      </div>
      {can(data, "rooms") && data.rooms.length === 0 && (
        <section className={panel + " flex flex-wrap items-center justify-between gap-3"}>
          <div><h2 className="font-semibold">Tạo phòng đầu tiên</h2><p className="mt-1 text-sm text-muted-foreground">Sau khi có phòng, bạn có thể thêm khách và lập hợp đồng.</p></div>
          <Button onClick={() => open({ kind: "room" })}><DoorOpen />Thêm phòng</Button>
        </section>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {renter ? <section className={panel + " space-y-3"}>
          <h2 className="font-semibold">Hợp đồng của tôi</h2>
          {!data.contracts.length && <p className="text-sm text-muted-foreground">Chưa có hợp đồng.</p>}
          {data.contracts.map(c => <div key={c.id} className="space-y-1 border-t pt-3 text-sm">
            <p className="font-semibold">Phòng {c.roomName} · {statuses[c.status]}</p>
            <p>{formatShortDate(c.startDate)} – {c.endDate ? formatShortDate(c.endDate) : "Chưa xác định"}</p>
            <p>{money(c.rent)}/tháng · Cọc {money(c.deposit)}</p>
            {c.note && <p className="text-muted-foreground wrap-anywhere">{c.note}</p>}
          </div>)}
        </section> : null}
        {(tasks.length > 0) && <section className={panel}>
          <h2 className="mb-2 font-semibold">Cần xử lý</h2>
          {actionable.length === 0 ? <p className="flex gap-2 py-3 text-sm text-muted-foreground"><CircleCheck className="size-5 text-primary" />Không có việc tồn đọng.</p> :
            actionable.map(([n, label, page]) => <button type="button" key={label} onClick={() => go(page)}
              className="flex w-full items-center gap-3 border-b py-3 text-left text-sm last:border-0 hover:text-primary">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-500/10 font-semibold text-amber-700 dark:text-amber-300">{n}</span>
              <span className="flex-1">{label}</span><ArrowRight className="size-4 text-muted-foreground" />
            </button>)}
        </section>}
        <section className={panel + (renter ? " lg:col-span-2" : "")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-semibold"><Bell className="size-4 text-primary" />Thông báo</h2>
            {can(data, "notifications") && <Button variant="outline" size="sm" onClick={() => open({ kind: "notice" })}><Send />Gửi thông báo</Button>}
          </div>
          {!data.notices.length && <p className="pt-4 text-sm text-muted-foreground">Chưa có thông báo trong khu này.</p>}
          <div className="mt-2 max-h-72 divide-y overflow-y-auto">
            {data.notices.map(n => <div key={n.id} className="flex items-start gap-3 py-3">
              <div className="min-w-0 flex-1 space-y-1 text-sm wrap-anywhere">
                <p className={n.read ? "font-medium text-muted-foreground" : "font-semibold"}>{n.title}</p>
                <p>{n.message}</p><p className="text-xs text-muted-foreground">{formatDateTime(n.createdAt)}</p>
              </div>
              {!n.read && <Button variant="ghost" size="icon" aria-label={"Đánh dấu đã đọc " + n.title}
                onClick={() => save({ method: "post", path: "/" + data.property.id + "/notices/" + n.id + "/read", message: "Đã đánh dấu đọc." })}><Check /></Button>}
            </div>)}
          </div>
        </section>
      </div>
    </div>
  );
}
