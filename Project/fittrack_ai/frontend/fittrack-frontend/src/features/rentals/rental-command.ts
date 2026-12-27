import type { RentalWrite, Workspace } from "@/api/rentals.api";
import type { Editor } from "./rental-logic";

export function rentalCommand(editor: Editor, workspace: Workspace | undefined, form: FormData, operationId: string): RentalWrite {
  const text = (key: string) => String(form.get(key) ?? "").trim();
  const number = (key: string) => Number(text(key));
  const list = (key: string) => {
    const values = form.getAll(key).map(String);
    if (!values.length) throw new Error("Vui lòng chọn ít nhất một mục.");
    return values;
  };
  const write = (path: string, data: Record<string, unknown>, message: string, method: "post" | "put" = "post"): RentalWrite =>
    ({ method, path, data, message });
  const upsert = (path: string, id: string | undefined, data: Record<string, unknown>, message: string) =>
    write(path + (id ? "/" + id : ""), data, message, id ? "put" : "post");

  if (editor.kind === "property") return upsert("", editor.item?.id, {
    name: text("name"), address: text("address"), version: editor.item?.version,
  }, "Đã lưu khu trọ.");
  if (!workspace || editor.kind === "code") throw new Error("Hãy chọn lại khu trọ.");
  const base = "/" + workspace.property.id;
  const month = workspace.month;
  const note = text("note");
  switch (editor.kind) {
    case "room":
      return upsert(base + "/rooms", editor.item?.id, {
        version: editor.item?.version,
        name: text("name"), rent: number("rent"), maintenance: form.has("maintenance"), note,
      }, "Đã lưu phòng.");
    case "tenant":
      return upsert(base + "/tenants", editor.item?.id, {
        version: editor.item?.version,
        name: text("name"), phone: text("phone"), userId: text("userId") || null, note,
      }, "Đã lưu khách thuê.");
    case "contract":
      return upsert(base + "/contracts", editor.item?.id, {
        version: editor.item?.version,
        roomId: text("roomId"), tenantId: text("tenantId"), startDate: text("startDate"),
        endDate: text("endDate") || null, rent: number("rent"), deposit: number("deposit"), note,
      }, "Đã lưu hợp đồng.");
    case "end":
      return write(base + "/contracts/" + editor.item.id + "/end?date=" + encodeURIComponent(text("date"))
        + "&version=" + editor.item.version, {}, "Đã cập nhật ngày trả phòng.");
    case "reading":
      return upsert(base + "/readings", editor.item?.id, {
        version: editor.item?.version,
        roomId: editor.roomId, month, electricPrevious: number("electricPrevious"), electricCurrent: number("electricCurrent"),
        electricRate: number("electricRate"), waterPrevious: number("waterPrevious"), waterCurrent: number("waterCurrent"),
        waterRate: number("waterRate"),
      }, "Đã ghi chỉ số điện nước.");
    case "invoice": {
      const choices = list("contractIds").map(contractId => {
        const revision = workspace.contracts.find(c => c.id === contractId)?.billingRevision;
        if (!revision) throw new Error("Hãy tải lại dữ liệu và xem lại hóa đơn.");
        return { contractId, revision };
      });
      return write(base + "/invoices", { choices, month, dueDate: text("dueDate") || null,
        serviceAmount: number("serviceAmount"), discount: number("discount"), note }, "Đã lập " + choices.length + " hóa đơn.");
    }
    case "payment": {
      const renter = workspace.property.role === "TENANT";
      return write(base + "/invoices/" + editor.item.id + "/payments", {
        operationId, intent: renter ? "REPORT_TRANSFER" : "RECORD_RECEIPT",
        amount: number("amount"), paidAt: text("paidAt"), method: renter ? "BANK_TRANSFER" : text("method"),
        component: text("component") || null, note,
      }, renter ? "Đã báo chuyển khoản. Vui lòng chờ xác nhận." : "Đã ghi nhận khoản thu.");
    }
    case "review":
      return write(base + "/payments/" + editor.item.id + "/review", { approve: editor.approve, reason: text("reason") || null },
        editor.approve ? "Đã xác nhận thanh toán." : "Đã từ chối yêu cầu.");
    case "bank":
      return write(base + "/bank", { version: workspace.property.version, bankName: text("bankName"), accountName: text("accountName"),
        accountNumber: text("accountNumber"), qrUrl: text("qrUrl") }, "Đã lưu thông tin nhận tiền.", "put");
    case "staff":
      return write(base + "/staff", { id: editor.item?.id, version: editor.item?.version,
        userId: text("userId"), permissions: list("permissions") }, "Đã lưu quyền nhân viên.", "put");
    case "notice": {
      const tenantVersions = Object.fromEntries(list("tenantIds").map(id => {
        const tenant = workspace.tenants.find(t => t.id === id && t.linked);
        if (!tenant) throw new Error("Hãy tải lại danh sách khách thuê.");
        return [id, tenant.version];
      }));
      return write(base + "/notices", { tenantVersions, title: text("title"), message: text("message") }, "Đã gửi thông báo trong khu trọ.");
    }
  }
}
