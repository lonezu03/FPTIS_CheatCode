import { useState, type FormEvent, type InputHTMLAttributes } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import type { Grant, RentalWrite, Workspace } from "@/api/rentals.api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatCurrency as money, formatShortDate } from "@/lib/format";
import { rentalCommand } from "./rental-command";
import { amounts, availableLeases, components, grants, inputStyle, monthLabel, pending, type Editor } from "./rental-logic";

type Props = {
  editor: Editor;
  data?: Workspace;
  userId: string;
  busy: boolean;
  error: string;
  save: (command: RentalWrite) => void;
  close: () => void;
};
const fields = "grid gap-3 sm:grid-cols-2";
const hint = "text-sm leading-5 text-muted-foreground";
const check = "flex items-start gap-2 rounded-xl border p-3 text-sm has-checked:border-primary has-checked:bg-primary/5";
const title: Record<Editor["kind"], string> = {
  property: "Khu trọ", room: "Phòng trọ", tenant: "Khách thuê", contract: "Hợp đồng",
  end: "Trả phòng", reading: "Ghi chỉ số điện nước", invoice: "Lập hóa đơn", payment: "Ghi nhận thu",
  review: "Xác nhận thanh toán", staff: "Quyền nhân viên", bank: "Thông tin nhận tiền",
  notice: "Gửi thông báo", code: "Mã tài khoản AnCai",
};

function Field({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <label className="grid min-w-0 gap-1.5 text-sm font-medium">{label}
    <input className={inputStyle} {...props} />
  </label>;
}

function Amount({ name, label, value, step = 1, min = 0, max = 999999999999 }: {
  name: string; label: string; value?: number | null; step?: number; min?: number; max?: number;
}) {
  return <Field name={name} label={label} type="number" inputMode={step === 1 ? "numeric" : "decimal"}
    min={min} step={step} max={max} defaultValue={value ?? ""} required />;
}

function Note({ value }: { value?: string | null }) {
  return <Field name="note" label="Ghi chú" defaultValue={value ?? ""} maxLength={500} />;
}

function ContractFields({ data, editor }: { data: Workspace; editor: Extract<Editor, { kind: "contract" }> }) {
  const c = editor.item;
  const rooms = data.rooms.filter(r => r.status !== "MAINTENANCE" || r.id === c?.roomId);
  const [roomId, setRoom] = useState(c?.roomId ?? editor.roomId ?? rooms[0]?.id);
  const rent = c?.roomId === roomId ? c?.rent : rooms.find(r => r.id === roomId)?.rent;
  if (!rooms.length || !data.tenants.length) return <p className={hint}>Cần có phòng không bảo trì và khách thuê trước khi lập hợp đồng.</p>;
  return <>
    <div className={fields}>
      <label className="space-y-1.5">Phòng
        <select className={inputStyle} name="roomId" value={roomId} required onChange={e => setRoom(e.target.value)}>
          {rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </label>
      <label className="space-y-1.5">Khách thuê
        <select className={inputStyle} name="tenantId" defaultValue={c?.tenantId ?? editor.tenantId ?? ""} required>
          <option value="">Chọn khách</option>
          {data.tenants.map(t => <option key={t.id} value={t.id}>{t.name}{t.phone ? " · " + t.phone : ""}</option>)}
        </select>
      </label>
      <Field label="Ngày bắt đầu" name="startDate" type="date" required defaultValue={c?.startDate ?? data.today} />
      <Field label="Ngày kết thúc" name="endDate" type="date" defaultValue={c?.endDate ?? ""} />
      <Amount key={roomId} label="Giá thuê mỗi tháng (đ)" name="rent" value={rent} />
      <Amount label="Tiền cọc (đ)" name="deposit" value={c?.deposit ?? 0} />
    </div>
    <Note value={c?.note} />
    <p className={hint}>Người thuê được xem ghi chú hợp đồng. Ngày kết thúc là ngày thuê cuối cùng.</p>
  </>;
}

function ReadingFields({ data, editor }: { data: Workspace; editor: Extract<Editor, { kind: "reading" }> }) {
  const m = editor.item;
  const prev = data.readings.find(r => r.roomId === editor.roomId && r.month !== data.month);
  return <>
    <p className="font-semibold">Phòng {data.rooms.find(r => r.id === editor.roomId)?.name} · {monthLabel(data.month)}</p>
    {prev && !m && <p className={hint}>Đã điền chỉ số đầu kỳ và đơn giá từ tháng trước. Hãy kiểm tra trước khi lưu.</p>}
    {(["electric", "water"] as const).map(kind => {
      const unit = kind === "electric" ? "Điện (kWh)" : "Nước (m³)";
      return <fieldset key={kind} className="space-y-2">
        <legend className="font-semibold">{unit}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          <Amount label="Đầu kỳ" name={kind + "Previous"} value={m?.[`${kind}Previous`] ?? prev?.[`${kind}Current`] ?? 0} step={0.001} max={9999999999.999} />
          <Amount label="Cuối kỳ" name={kind + "Current"} value={m?.[`${kind}Current`]} step={0.001} max={9999999999.999} />
          <Amount label="Đơn giá (đ)" name={kind + "Rate"} value={m?.[`${kind}Rate`] ?? prev?.[`${kind}Rate`]} max={999999999} />
        </div>
      </fieldset>;
    })}
    <p className={hint}>Nếu không thu tiền điện hoặc nước, nhập 0 cho đơn giá tương ứng.</p>
  </>;
}

function InvoiceFields({ data, roomId }: { data: Workspace; roomId?: string }) {
  const choices = availableLeases(data).filter(c => !roomId || c.roomId === roomId);
  const [selected, setSelected] = useState<string[]>(choices.length === 1 ? [choices[0].id] : []);
  const [fees, setFees] = useState({ serviceAmount: 0, discount: 0 });
  const used = new Set(choices.filter(c => selected.includes(c.id)).map(c => c.roomId));
  const unambiguous = choices.filter(c => choices.filter(other => other.roomId === c.roomId).length === 1);
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="font-semibold">Kỳ {monthLabel(data.month)} · Đã chọn {selected.length} phòng</p>
      {unambiguous.length > 1 && <Button type="button" variant="outline" size="sm"
        onClick={() => setSelected(selected.length ? [] : unambiguous.slice(0, 200).map(c => c.id))}>
        {selected.length ? "Bỏ chọn" : "Chọn các phòng chỉ có một hợp đồng"}
      </Button>}
    </div>
    <div className="max-h-60 space-y-2 overflow-auto">
      {choices.map(c => {
        const meter = data.readings.find(r => r.roomId === c.roomId && r.month === data.month)!;
        const cost = amounts(meter);
        const checked = selected.includes(c.id);
        return <label key={c.id} className={check}>
          <input type="checkbox" name="contractIds" value={c.id} checked={checked} className="mt-1 size-4 shrink-0"
            disabled={!checked && (used.has(c.roomId) || selected.length >= 200)}
            onChange={() => setSelected(checked ? selected.filter(id => id !== c.id) : [...selected, c.id])} />
          <span className="min-w-0 flex-1 wrap-anywhere">
            <strong>{c.roomName} · {c.tenantName}</strong>
            <span className="block text-xs text-muted-foreground">{formatShortDate(c.startDate)} – {c.endDate ? formatShortDate(c.endDate) : "Chưa xác định"}</span>
            <span className="block text-xs text-muted-foreground">Phòng {money(c.rent)} · Điện {money(cost.electric)} · Nước {money(cost.water)}</span>
            <span className="mt-1 block font-semibold">{money(c.rent + cost.electric + cost.water + fees.serviceAmount - fees.discount)}</span>
          </span>
        </label>;
      })}
    </div>
    <p className={hint}>Chọn một hợp đồng cho mỗi phòng. Các khoản bên dưới áp dụng cho từng hóa đơn đã chọn.</p>
    <div className={fields}>
      {(["serviceAmount", "discount"] as const).map(key => <Field key={key} type="number" name={key} min={0} step={1} required
        label={key === "serviceAmount" ? "Dịch vụ (đ)" : "Giảm trừ (đ)"} defaultValue={0}
        onChange={e => setFees({ ...fees, [key]: Number(e.target.value) })} />)}
    </div>
    <Field name="dueDate" label="Hạn thanh toán" type="date" />
    <Note />
  </>;
}

function Body({ editor, data, userId }: Pick<Props, "data" | "editor" | "userId">) {
  if (editor.kind === "code") return <>
    <p className={hint}>Chỉ gửi mã này cho chủ trọ bạn tin cậy để liên kết tài khoản AnCai với hồ sơ thuê hoặc nhân viên.</p>
    <Field label="Mã của tôi" readOnly value={userId} onFocus={e => e.currentTarget.select()} />
    <Button type="button" onClick={async () => {
      try { await navigator.clipboard.writeText(userId); toast.success("Đã sao chép mã."); }
      catch { toast.error("Vui lòng chọn mã và sao chép thủ công."); }
    }}><Copy />Sao chép mã</Button>
  </>;
  if (editor.kind === "property") return <>
    <Field name="name" label="Tên khu trọ" defaultValue={editor.item?.name} maxLength={120} required />
    <Field name="address" label="Địa chỉ" defaultValue={editor.item?.address ?? ""} maxLength={300} />
  </>;
  if (!data) return null;
  switch (editor.kind) {
    case "room": return <>
      <Field name="name" label="Tên phòng" defaultValue={editor.item?.name} maxLength={80} required />
      <Amount name="rent" label="Giá thuê mỗi tháng (đ)" value={editor.item?.rent} />
      <label className={check}><input type="checkbox" name="maintenance" defaultChecked={editor.item?.status === "MAINTENANCE"} />Đang bảo trì</label>
      <Note value={editor.item?.note} />
    </>;
    case "tenant": return <>
      <Field name="name" label="Họ và tên" defaultValue={editor.item?.name} maxLength={120} required />
      <Field name="phone" label="Số điện thoại" type="tel" defaultValue={editor.item?.phone ?? ""} maxLength={32} />
      <Note value={editor.item?.note} />
      {data.property.role === "OWNER" && <>
        <Field name="userId" label="Mã tài khoản AnCai (tùy chọn)" defaultValue={editor.item?.userId ?? ""} maxLength={255} />
        <p className={hint}>Người thuê lấy mã ở mục Mã của tôi. Kiểm tra kỹ trước khi lưu vì tài khoản này sẽ xem được các hợp đồng và hóa đơn của khách tại khu này. Xóa mã để ngừng liên kết.</p>
      </>}
    </>;
    case "contract": return <ContractFields data={data} editor={editor} />;
    case "end": return <>
      <p>Phòng {editor.item.roomName} · {editor.item.tenantName}</p>
      <Field type="date" label="Ngày thuê cuối cùng" name="date" required min={editor.item.startDate}
        max={editor.item.endDate ?? undefined} defaultValue={data.today} />
      <p className={hint}>Phòng sẽ chuyển sang trống từ ngày tiếp theo nếu chưa có hợp đồng mới.</p>
    </>;
    case "reading": return <ReadingFields data={data} editor={editor} />;
    case "invoice": return <InvoiceFields data={data} roomId={editor.roomId} />;
    case "payment": return <>
      <p className="font-semibold">Phòng {editor.item.roomName} · {monthLabel(editor.item.month)} · Còn {money(editor.item.balance)}</p>
      {pending(editor.item).length > 0 && <p className="text-amber-700 dark:text-amber-300">Hóa đơn đã có khoản chờ duyệt. Hãy kiểm tra để tránh ghi trùng.</p>}
      <Amount name="amount" label="Số tiền (đ)" min={1} max={editor.item.balance} value={editor.item.balance} />
      <Field type="date" name="paidAt" label="Ngày thanh toán" defaultValue={data.today} required />
      {data.property.role !== "TENANT" && <label>Hình thức
        <select className={inputStyle} name="method"><option value="CASH">Tiền mặt</option><option value="BANK_TRANSFER">Chuyển khoản</option></select>
      </label>}
      {editor.item.discount ? <p className={hint}>Hóa đơn có giảm trừ chỉ hỗ trợ thanh toán chung.</p> : <label>Khoản thanh toán
        <select className={inputStyle} name="component"><option value="">Thanh toán chung</option>
          {Object.entries(components).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </label>}
      <Note />
      {data.property.role === "TENANT" && <p className={hint}>Chỉ báo khi bạn đã chuyển tiền. Công nợ sẽ giảm sau khi giao dịch được duyệt.</p>}
    </>;
    case "review": return <>
      <p className="text-lg font-semibold">{money(editor.item.amount)} · Phòng {editor.invoice.roomName}</p>
      <p>{editor.invoice.tenantName} · {formatShortDate(editor.item.paidAt)}</p>
      {editor.item.note && <p>{editor.item.note}</p>}
      {editor.approve ? <p className={hint}>Chỉ duyệt sau khi đã nhận đủ khoản chuyển này. Thao tác sẽ ghi nhận tiền vào hóa đơn kỳ {monthLabel(editor.invoice.month)}.</p> :
        <Field name="reason" label="Lý do từ chối" maxLength={500} required />}
    </>;
    case "bank": return <>
      <Field label="Ngân hàng" name="bankName" maxLength={120} defaultValue={data.bank?.bankName ?? ""} />
      <Field label="Số tài khoản" name="accountNumber" maxLength={60} defaultValue={data.bank?.accountNumber ?? ""} />
      <Field label="Chủ tài khoản" name="accountName" maxLength={120} defaultValue={data.bank?.accountName ?? ""} />
      <Field label="Đường dẫn ảnh QR (HTTPS)" type="url" name="qrUrl" maxLength={500} defaultValue={data.bank?.qrUrl ?? ""} />
    </>;
    case "staff": return <>
      <Field label="Mã tài khoản AnCai" name="userId" defaultValue={editor.item?.userId} maxLength={255} required readOnly={!!editor.item} />
      <p className={hint}>Nhân viên lấy mã ở mục Mã của tôi. Chỉ chọn nhiệm vụ được phép thực hiện tại khu này.</p>
      <div className={fields}>{Object.entries(grants).map(([key, label]) =>
        <label className={check} key={key}><input type="checkbox" name="permissions" value={key} className="mt-1"
          defaultChecked={editor.item?.permissions.includes(key as Grant)} />{label}</label>)}</div>
    </>;
    case "notice": return <>
      <Field name="title" label="Tiêu đề" required maxLength={160} />
      <label>Nội dung<textarea className={inputStyle + " h-24 py-2"} name="message" required maxLength={1000} /></label>
      <fieldset className="max-h-52 space-y-2 overflow-y-auto"><legend>Người nhận trong khu</legend>
        {!data.tenants.some(t => t.linked) && <p className={hint}>Chưa có khách thuê liên kết tài khoản.</p>}
        {data.tenants.filter(t => t.linked).map(t => <label key={t.id} className={check}>
          <input type="checkbox" name="tenantIds" value={t.id} />{t.name}
        </label>)}
      </fieldset>
    </>;
  }
}

export default function RentalDialog(props: Props) {
  const { editor, data, save, busy, error, close } = props;
  const [validation, setValidation] = useState("");
  const [operationId] = useState(() => crypto.getRandomValues(new Uint32Array(4)).join("-"));
  const label = editor.kind === "payment" && data?.property.role === "TENANT" ? "Báo chuyển khoản"
    : editor.kind === "review" && !editor.approve ? "Từ chối yêu cầu" : title[editor.kind];
  const unavailable = editor.kind === "contract" && (!data?.tenants.length || !data.rooms.some(r => r.status !== "MAINTENANCE"))
    || editor.kind === "notice" && !data?.tenants.some(t => t.linked);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || editor.kind === "code") return;
    try {
      setValidation("");
      save(rentalCommand(editor, data, new FormData(e.currentTarget), operationId));
    } catch (err) {
      setValidation(err instanceof Error ? err.message : "Vui lòng kiểm tra lại dữ liệu.");
    }
  }
  const action = ["invoice", "payment", "review", "notice", "end"].includes(editor.kind) ? label : "Lưu";
  return <Dialog open onOpenChange={value => { if (!value && !busy) close(); }}>
    <DialogContent className="sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>{label}</DialogTitle>
        <DialogDescription>{editor.kind === "code" ? "Liên kết với chủ trọ" : editor.kind === "property" ? "Thông tin khu trọ" : data?.property.name}</DialogDescription>
      </DialogHeader>
      <form className="grid min-w-0 gap-4 wrap-anywhere" onSubmit={submit}>
        <Body {...props} />
        {(validation || error) && <p role="alert" className="text-sm text-destructive">{validation || error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close} disabled={busy}>{editor.kind === "code" || unavailable ? "Đóng" : "Hủy"}</Button>
          {editor.kind !== "code" && !unavailable && <Button type="submit" disabled={busy}>{busy ? "Đang lưu…" : action}</Button>}
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
