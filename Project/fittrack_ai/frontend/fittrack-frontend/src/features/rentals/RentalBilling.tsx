import { useState } from "react";
import { Check, Plus, ReceiptText, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency as money, formatShortDate } from "@/lib/format";
import { normalizeSearch } from "@/lib/navigation";
import { availableLeases, can, components, inputStyle, monthLabel, panel, pending, statuses, usage, type RentalActions } from "./rental-logic";
import type { Invoice, Payment } from "@/api/rentals.api";
import { PaymentDetails } from "./RentalOverview";

function Transaction({ item, invoice, actions }: { item: Payment; invoice: Invoice; actions: RentalActions }) {
  return <div className="space-y-1 border-t py-3 text-sm wrap-anywhere">
    <p className="font-medium">{statuses[item.status]} · {money(item.amount)}</p>
    <p className="text-muted-foreground">{formatShortDate(item.paidAt)} · {item.method === "CASH" ? "Tiền mặt" : "Chuyển khoản"} · {item.component ? components[item.component] : "Thanh toán chung"}</p>
    {item.note && <p>{item.note}</p>}
    {item.reason && <p className="text-destructive">Lý do từ chối · {item.reason}</p>}
    {item.status === "PENDING" && can(actions.data, "payments") && <div className="flex flex-wrap gap-2 pt-1">
      <Button size="sm" onClick={() => actions.open({ kind: "review", item, invoice, approve: true })}><Check />Duyệt</Button>
      <Button size="sm" variant="outline" onClick={() => actions.open({ kind: "review", item, invoice, approve: false })}><X />Từ chối</Button>
    </div>}
  </div>;
}

function Bill({ bill, actions }: { bill: Invoice; actions: RentalActions }) {
  const { data, open, remove } = actions;
  const renter = data.property.role === "TENANT";
  const meter = bill.reading;
  const waiting = pending(bill);
  const rows = [
    ["Tiền phòng", bill.rent],
    [`Điện · ${usage(meter.electricCurrent, meter.electricPrevious)} kWh × ${money(meter.electricRate)}`, bill.electricAmount],
    [`Nước · ${usage(meter.waterCurrent, meter.waterPrevious)} m³ × ${money(meter.waterRate)}`, bill.waterAmount],
    ["Dịch vụ", bill.serviceAmount],
    ["Giảm trừ", -bill.discount],
    ["Tổng cộng", bill.total],
    [renter ? "Đã trả" : "Đã thu", bill.paid],
  ] as const;
  return <article className={panel + " space-y-3 text-sm wrap-anywhere"}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="text-base font-semibold">Phòng {bill.roomName} · {bill.tenantName}</h3>
        <p className="mt-1 text-muted-foreground">Kỳ {monthLabel(bill.month)}{bill.dueDate ? " · Hạn " + formatShortDate(bill.dueDate) : ""}</p>
      </div>
      <span className={"rounded-lg px-2.5 py-1 text-xs font-semibold " + (bill.status === "OVERDUE" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary")}>{statuses[bill.status]}</span>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><p className="text-xs text-muted-foreground">Còn lại</p><p className="text-xl font-semibold tabular-nums">{money(bill.balance)}</p></div>
      {bill.balance > 0 && (renter || can(data, "payments")) &&
        <Button size="sm" onClick={() => open({ kind: "payment", item: bill })}>{renter ? "Báo chuyển khoản" : "Ghi nhận thu"}</Button>}
    </div>
    {waiting.map(item => <Transaction key={item.id} item={item} invoice={bill} actions={actions} />)}
    <details className="border-t pt-3">
      <summary className="cursor-pointer font-semibold text-primary">Chi tiết hóa đơn và giao dịch</summary>
      <dl className="my-3 space-y-2">
        {rows.map(([label, amount]) => <div className="flex flex-wrap justify-between gap-1" key={label}>
          <dt className="text-muted-foreground">{label}</dt><dd className="font-medium tabular-nums">{money(amount)}</dd>
        </div>)}
      </dl>
      <p className="mb-2 text-xs text-muted-foreground">Điện {meter.electricPrevious} → {meter.electricCurrent} kWh · Nước {meter.waterPrevious} → {meter.waterCurrent} m³</p>
      {bill.note && <p className="mb-2">{bill.note}</p>}
      {bill.payments.filter(p => p.status !== "PENDING").map(item => <Transaction key={item.id} item={item} invoice={bill} actions={actions} />)}
      {can(data, "invoices") && bill.canDelete && <Button size="sm" variant="ghost" className="text-destructive"
        onClick={() => remove("/invoices/" + bill.id, "hóa đơn phòng " + bill.roomName + " kỳ " + monthLabel(bill.month))}><Trash2 />Xóa hóa đơn</Button>}
    </details>
  </article>;
}

export default function RentalBilling(actions: RentalActions) {
  const { data, open } = actions;
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const renter = data.property.role === "TENANT";
  const available = availableLeases(data);
  const results = data.invoices.filter(bill => {
    const matches = normalizeSearch(bill.roomName + " " + bill.tenantName).includes(normalizeSearch(search));
    return matches && (filter === "pending" ? pending(bill).length > 0 : filter === "open" ? bill.balance > 0
      : filter === "paid" ? bill.status === "PAID" : true);
  });
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="flex items-center gap-2 font-semibold"><ReceiptText className="size-5 text-primary" />Hóa đơn · {monthLabel(data.month)}</h2>
        <p className="mt-1 text-sm text-muted-foreground">Bao gồm các kỳ khác còn nợ hoặc chờ duyệt.</p></div>
      {can(data, "invoices") && <Button onClick={() => open({ kind: "invoice" })} disabled={!available.length}><Plus />Lập hóa đơn</Button>}
    </div>
    {can(data, "invoices") && !available.length && <p className="text-sm text-muted-foreground">Để lập hóa đơn mới cần có hợp đồng trong kỳ, chỉ số điện nước và phòng chưa lập hóa đơn.</p>}
    {renter && <div className={panel}><h3 className="mb-2 font-semibold">Thông tin nhận tiền</h3><PaymentDetails bank={data.bank} /></div>}
    <div className="flex flex-wrap gap-2">
      <input className={inputStyle + " max-w-sm flex-1 basis-48"} type="search" aria-label="Tìm hóa đơn" placeholder="Tìm theo phòng hoặc khách" value={search} onChange={e => setSearch(e.target.value)} />
      <select className={inputStyle + " max-w-40"} aria-label="Lọc hóa đơn" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="all">Tất cả</option><option value="open">Còn nợ</option>
        {(renter || can(data, "payments")) && <option value="pending">Chờ duyệt</option>}
        <option value="paid">Đã thu đủ</option>
      </select>
    </div>
    {results.length ? <div className="grid items-start gap-4 xl:grid-cols-2">
      {results.map(bill => <Bill key={bill.id} bill={bill} actions={actions} />)}
    </div> : <p className={panel + " text-sm text-muted-foreground"}>Không có hóa đơn phù hợp.</p>}
  </section>;
}
