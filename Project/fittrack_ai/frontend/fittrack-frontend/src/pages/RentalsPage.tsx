import { useState } from "react";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Building2, ChevronLeft, ChevronRight, ContactRound, Plus } from "lucide-react";
import { toast } from "sonner";
import { getRental, getRentals, writeRental, type Workspace } from "@/api/rentals.api";
import { useAuthStore } from "@/store/auth.store";
import { useConfirm } from "@/components/common/ConfirmDialog";
import ErrorState from "@/components/common/ErrorState";
import TableLoading from "@/components/common/TableLoading";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/format";
import { vietnamToday } from "@/lib/vietnam-time";
import { inputStyle, panel, roles, shiftMonth, tabs, type Editor, type RentalActions, type Tab } from "@/features/rentals/rental-logic";
import RentalDialog from "@/features/rentals/RentalDialog";
import RentalOverview from "@/features/rentals/RentalOverview";
import { Operations, Meters, Settings } from "@/features/rentals/RentalOperations";
import RentalBilling from "@/features/rentals/RentalBilling";

export default function RentalsPage() {
  const userId = useAuthStore(s => s.user?.userId);
  return userId ? <Rentals key={userId} userId={userId} /> : null;
}

function Rentals({ userId }: { userId: string }) {
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<{ scope: string; editor: Editor; snapshot?: Workspace } | null>(null);
  const client = useQueryClient();
  const confirm = useConfirm();
  const key = ["rentals", userId];
  const portfolio = useQuery({
    queryKey: [...key, "properties"], queryFn: getRentals, gcTime: 0, retry: false, refetchInterval: 60_000,
  });
  const properties = portfolio.data?.properties ?? [];
  const selected = properties.find(p => p.id === params.get("khu")) ?? properties[0];
  const id = selected?.id;
  const selectedMonth = params.get("thang") ?? "";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth) && !selectedMonth.startsWith("0000")
    ? selectedMonth : vietnamToday().slice(0, 7);
  const workspace = useQuery({
    queryKey: [...key, id, month], queryFn: () => getRental(id, month),
    enabled: !!id && !portfolio.isError, retry: false, gcTime: 0, refetchInterval: 60_000,
  });
  const data = !workspace.isError && !portfolio.isError ? workspace.data : undefined;
  const sections = data ? tabs(data) : [];
  // Never submit an open form to a different property after membership changes or browser navigation.
  const scope = [id, month, data?.property.role, data?.property.permissions.join(",")].join("|");
  const editor = dialog?.scope === scope ? dialog.editor : null;
  const tab = sections.find(entry => entry.key === params.get("muc"))?.key ?? "overview";
  function select(site: string, period: string, page: Tab) {
    setDialog(null);
    setParams({ khu: site, thang: period, muc: page });
  }
  const mutation = useMutation({
    mutationFn: writeRental,
    onSuccess: async (result, command) => {
      setDialog(null);
      if (command.path === "" && result?.id) select(result.id, month, "overview");
      if (command.method === "delete" && command.path === "/" + id) setParams({});
      await client.invalidateQueries({ queryKey: key });
      toast.success(command.message);
    },
    onError: (error) => {
      if (isAxiosError(error) && [403, 404, 409].includes(error.response?.status ?? 0)) {
        void client.invalidateQueries({ queryKey: key });
      }
      if (!editor) toast.error(getApiErrorMessage(error, "Không thể cập nhật dữ liệu nhà trọ."));
    },
  });
  // A background refresh must not replace the version or amounts a user is reviewing.
  const open = (next: Editor) => { mutation.reset(); setDialog({ scope, editor: next, snapshot: data }); };
  async function remove(resource: string, label: string) {
    const revoke = resource.startsWith("/staff/");
    const title = revoke ? "Thu hồi quyền nhân viên?" : "Xóa " + label + "?";
    const description = revoke ? label + " sẽ mất quyền truy cập khu trọ này." : "Thao tác này không thể hoàn tác.";
    if (await confirm({ title, description, confirmText: revoke ? "Thu hồi" : "Xóa", destructive: true })) {
      mutation.mutate({ method: "delete", path: "/" + id + resource, message: revoke ? "Đã thu hồi quyền." : "Đã xóa " + label + "." });
    }
  }
  function content() {
    if (portfolio.isError || (id && workspace.isError)) {
      return <ErrorState title="Không thể mở khu trọ" message={getApiErrorMessage(portfolio.error ?? workspace.error, "Vui lòng thử lại.")}
        onRetry={() => void client.invalidateQueries({ queryKey: key })} />;
    }
    if (portfolio.isPending || (id && !data)) return <TableLoading rows={4} />;
    if (!id || !data) return (
      <div className={panel + " flex flex-col items-center gap-4 py-12 text-center sm:py-16"}>
        <div className="grid size-16 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600"><Building2 className="size-8" /></div>
        <h2 className="text-xl font-semibold">Chưa có khu trọ</h2>
        <p className="max-w-md text-sm leading-6 text-muted-foreground">Tạo khu trọ để thêm phòng và hợp đồng. Nếu bạn là nhân viên hoặc người thuê, hãy gửi mã AnCai của bạn cho chủ trọ để được liên kết.</p>
        <Button onClick={() => open({ kind: "property" })}><Plus />Tạo khu trọ</Button>
      </div>
    );
    const actions: RentalActions = { data, open, go: page => select(id, month, page), remove, save: mutation.mutate };
    return (
      <>
        <nav aria-label="Nghiệp vụ nhà trọ" className="flex max-w-full flex-wrap gap-1 rounded-2xl border bg-muted/60 p-1">
          {sections.map(({ key, label }) => (
            <button key={key} type="button" aria-current={tab === key ? "page" : undefined}
              onClick={() => actions.go(key)}
              className={"min-h-10 grow rounded-xl px-2 text-sm font-semibold transition sm:grow-0 sm:px-3.5 " +
                (tab === key ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground")}>{label}</button>
          ))}
        </nav>
        <div key={scope + tab}>
          {tab === "overview" && <RentalOverview {...actions} />}
          {tab === "leases" && <Operations {...actions} />}
          {tab === "meters" && <Meters {...actions} />}
          {tab === "billing" && <RentalBilling {...actions} />}
          {tab === "settings" && <Settings {...actions} />}
        </div>
      </>
    );
  }
  return (
    <section className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Quản lý nhà trọ" />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => open({ kind: "code" })}><ContactRound />Mã của tôi</Button>
          {id && <Button onClick={() => open({ kind: "property" })}><Plus />Thêm khu</Button>}
        </div>
      </div>
      {selected && !portfolio.isError && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 basis-60 items-center gap-2">
            <select aria-label="Khu trọ" className={inputStyle + " max-w-sm font-semibold"} value={id}
              onChange={e => select(e.target.value, month, "overview")}>
              {properties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <span className="shrink-0 rounded-lg bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary">{roles[data?.property.role ?? selected.role]}</span>
          </div>
          <div className="flex min-w-0 items-center gap-1">
            <Button variant="outline" size="icon" aria-label="Tháng trước" disabled={month === "0001-01"} onClick={() => select(id, shiftMonth(month, -1), tab)}><ChevronLeft /></Button>
            <input type="month" aria-label="Kỳ thu" className={inputStyle + " max-w-44"} value={month} min="0001-01" max="9999-12"
              onChange={e => { if (e.target.value) select(id, e.target.value, tab); }} />
            <Button variant="outline" size="icon" aria-label="Tháng sau" disabled={month === "9999-12"} onClick={() => select(id, shiftMonth(month, 1), tab)}><ChevronRight /></Button>
          </div>
        </div>
      )}
      {content()}
      {editor && (editor.kind === "code" || editor.kind === "property" || data) && (
        <RentalDialog editor={editor} data={dialog?.snapshot} userId={userId} save={mutation.mutate} busy={mutation.isPending}
          error={mutation.isError ? getApiErrorMessage(mutation.error, "Không thể cập nhật. Hãy thử lại.") : ""}
          close={() => setDialog(null)} />
      )}
    </section>
  );
}
