import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency as money, formatShortDate } from "@/lib/format";
import { normalizeSearch } from "@/lib/navigation";
import { PaymentDetails } from "./RentalOverview";
import { amounts, availableLeases, can, grants, inputStyle, monthLabel, panel, statuses, usage, type RentalActions } from "./rental-logic";

function EditActions({ edit, remove, label }: { edit: () => void; remove?: () => void; label: string }) {
  return <div className="flex">
    <Button variant="ghost" size="icon" aria-label={"Sửa " + label} onClick={edit}><Pencil /></Button>
    {remove && <Button variant="ghost" size="icon" aria-label={"Xóa " + label} onClick={remove} className="text-destructive"><Trash2 /></Button>}
  </div>;
}

const grid = "grid gap-3 md:grid-cols-2 2xl:grid-cols-3";
const row = "flex flex-wrap items-center justify-between gap-2";
const muted = "text-sm text-muted-foreground wrap-anywhere";
const card = panel + " space-y-2 text-sm wrap-anywhere";

export function Operations({ data, open, remove }: RentalActions) {
  const rooms = can(data, "rooms");
  const contracts = can(data, "contracts");
  const [section, setSection] = useState<"room" | "tenant" | "contract">(rooms ? "room" : "tenant");
  const [query, setQuery] = useState("");
  const tabs = [
    { id: "room", label: "Phòng", action: "Thêm phòng", show: rooms },
    { id: "tenant", label: "Khách thuê", action: "Thêm khách", show: contracts },
    { id: "contract", label: "Hợp đồng", action: "Lập hợp đồng", show: contracts },
  ] as const;
  const current = tabs.find(t => t.id === section && t.show) ?? tabs.find(t => t.show)!;
  const matches = (s: string) => normalizeSearch(s).includes(normalizeSearch(query));
  const cards = current.id === "room" ? data.rooms.filter(r => matches(r.name + " " + statuses[r.status])).map(r => (
    <article key={r.id} className={card}>
      <div className={row}><h3 className="text-base font-semibold">Phòng {r.name}</h3>
        <EditActions label={"phòng " + r.name} edit={() => open({ kind: "room", item: r })} remove={() => remove("/rooms/" + r.id, "phòng " + r.name)} /></div>
      <p>{money(r.rent)}/tháng</p>
      {r.note && <p className={muted}>{r.note}</p>}
      <div className={row}>
        <span className="rounded-lg bg-muted px-2.5 py-1 text-xs font-medium">{statuses[r.status]}</span>
        {contracts && r.status !== "MAINTENANCE" && <Button size="sm" variant="outline" onClick={() => open({ kind: "contract", roomId: r.id })}>Lập hợp đồng</Button>}
      </div>
    </article>
  )) : current.id === "tenant" ? data.tenants.filter(t => matches(t.name + " " + (t.phone ?? ""))).map(t => (
    <article key={t.id} className={card}>
      <div className={row}><h3 className="text-base font-semibold">{t.name}</h3>
        <EditActions label={"khách " + t.name} edit={() => open({ kind: "tenant", item: t })}
          remove={data.property.role === "OWNER" || !t.linked ? () => remove("/tenants/" + t.id, "khách " + t.name) : undefined} /></div>
      {t.phone && <p>{t.phone}</p>}
      {t.note && <p className={muted}>{t.note}</p>}
      <div className={row}>
        <span className={muted}>{t.linked ? "Đã liên kết AnCai" : "Chưa liên kết"}</span>
        <Button size="sm" variant="outline" onClick={() => open({ kind: "contract", tenantId: t.id })}>Lập hợp đồng</Button>
      </div>
    </article>
  )) : data.contracts.filter(c => matches(c.roomName + " " + c.tenantName + " " + statuses[c.status])).map(c => (
    <article key={c.id} className={card}>
      <div className={row}><h3 className="font-semibold">{c.roomName} · {c.tenantName}</h3>
        <EditActions label={"hợp đồng " + c.roomName} edit={() => open({ kind: "contract", item: c })} remove={() => remove("/contracts/" + c.id, "hợp đồng phòng " + c.roomName)} /></div>
      <p>{formatShortDate(c.startDate)} – {c.endDate ? formatShortDate(c.endDate) : "Chưa xác định"}</p>
      <p>{money(c.rent)}/tháng · Cọc {money(c.deposit)}</p>
      {c.note && <p className={muted}>{c.note}</p>}
      <div className={row}>
        <span className="text-primary">{statuses[c.status]}</span>
        {c.status === "ACTIVE" && <Button size="sm" variant="outline" onClick={() => open({ kind: "end", item: c })}>Trả phòng</Button>}
      </div>
    </article>
  ));
  return <section className="space-y-4">
    <div className={row}>
      <div className="flex flex-wrap gap-1">
        {tabs.filter(t => t.show).map(t => <Button key={t.id} size="sm" variant={current.id === t.id ? "secondary" : "ghost"} aria-pressed={current.id === t.id}
          onClick={() => { setSection(t.id); setQuery(""); }}>{t.label}</Button>)}
      </div>
      <Button onClick={() => open({ kind: current.id })}><Plus />{current.action}</Button>
    </div>
    <input type="search" className={inputStyle + " max-w-md"} aria-label="Tìm trong danh sách" placeholder={"Tìm " + current.label.toLowerCase()} value={query} onChange={e => setQuery(e.target.value)} />
    {cards.length ? <div className={grid}>{cards}</div> : <p className={panel + " text-sm text-muted-foreground"}>{query ? "Không tìm thấy kết quả." : "Chưa có " + current.label.toLowerCase() + "."}</p>}
  </section>;
}

export function Meters({ data, open, remove }: RentalActions) {
  const ready = availableLeases(data);
  const rows = data.readings.filter(r => r.month === data.month);
  return <section className="space-y-4">
    <h2 className="font-semibold">Đã ghi {rows.length}/{data.rooms.length} phòng · {monthLabel(data.month)}</h2>
    {!data.rooms.length && <p className={muted}>Chưa có phòng để ghi chỉ số.</p>}
    <div className={grid}>
      {data.rooms.map(room => {
        const meter = rows.find(r => r.roomId === room.id);
        const cost = meter && amounts(meter);
        return <article className={card} key={room.id}>
          <div className={row}>
            <h3 className="text-base font-semibold">Phòng {room.name}</h3>
            {meter?.invoiced ? <span className={muted}>Đã lập hóa đơn</span> : meter ?
              <EditActions label={"chỉ số " + room.name} edit={() => open({ kind: "reading", roomId: room.id, item: meter })} remove={() => remove("/readings/" + meter.id, "chỉ số phòng " + room.name)} /> :
              <Button size="sm" onClick={() => open({ kind: "reading", roomId: room.id })}>Ghi chỉ số</Button>}
          </div>
          {meter && cost ? <>
            <div className={row}><span>Điện · {usage(meter.electricCurrent, meter.electricPrevious)} kWh</span><span>{money(cost.electric)}</span></div>
            <div className={row}><span>Nước · {usage(meter.waterCurrent, meter.waterPrevious)} m³</span><span>{money(cost.water)}</span></div>
            {can(data, "invoices") && ready.some(c => c.roomId === room.id) && <Button size="sm" variant="outline" onClick={() => open({ kind: "invoice", roomId: room.id })}>Lập hóa đơn</Button>}
          </> : <p className={muted}>{statuses[room.status]} · Chưa ghi</p>}
        </article>;
      })}
    </div>
  </section>;
}

export function Settings({ data, open, remove }: RentalActions) {
  const site = data.property;
  return <div className="space-y-4">
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={card}>
        <div className={row}><h2 className="font-semibold">{site.name}</h2>
          <EditActions label="khu trọ" edit={() => open({ kind: "property", item: site })} remove={() => remove("", "khu " + site.name)} /></div>
        <p className={muted}>{site.address || "Chưa cập nhật địa chỉ"}</p>
      </section>
      <section className={card}>
        <div className={row}><h2 className="font-semibold">Thông tin nhận tiền</h2>
          <Button variant="outline" size="sm" onClick={() => open({ kind: "bank" })}>Cập nhật</Button></div>
        <PaymentDetails bank={data.bank} />
      </section>
    </div>
    <section className={card}>
      <div className={row}><h2 className="font-semibold">Nhân viên tại khu này</h2>
        <Button size="sm" onClick={() => open({ kind: "staff" })}><Plus />Thêm nhân viên</Button></div>
      {!data.staff.length && <p className={muted}>Chưa có nhân viên. Dùng mã AnCai của người nhận để cấp quyền trong khu này.</p>}
      {data.staff.map(s => <div key={s.id} className={row + " border-t py-3"}>
        <div className="min-w-0 flex-1 basis-48"><p className="font-medium">{s.name || s.userId}</p><p className={muted}>{s.permissions.map(p => grants[p]).join(" · ")}</p></div>
        <Button variant="outline" size="sm" onClick={() => open({ kind: "staff", item: s })}>Sửa quyền</Button>
        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => remove("/staff/" + s.id, s.name || "Nhân viên này")}>Thu hồi</Button>
      </div>)}
    </section>
  </div>;
}
