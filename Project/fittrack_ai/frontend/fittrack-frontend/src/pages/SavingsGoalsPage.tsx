import PageNav from '@/components/common/PageNav';
import PageHeader from '@/components/PageHeader';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { useState, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import TableLoading from '@/components/common/TableLoading';
import { Skeleton } from '@/components/ui/skeleton';
import { getApiErrorMessage } from '@/lib/format';
import { savingsApi as api, type SavingsGoal, type SavingsOperation } from '../api/savings.api';
const input = 'w-full rounded-xl border p-3';
export default function SavingsGoalsPage() {
    const confirm = useConfirm();
    const client = useQueryClient();
    const [page, setPage] = useState(0), [archived, setArchived] = useState(false), [error, setError] = useState(''), [draft, setDraft] = useState<Partial<SavingsGoal> | null>(null), [selected, setSelected] = useState<SavingsGoal | null>(null), [historyPage, setHistoryPage] = useState(0), [amount, setAmount] = useState(''), [type, setType] = useState<'ADD' | 'RELEASE'>('ADD'), [note, setNote] = useState('');
    const listing=useQuery({queryKey:['savings-goals',page,archived],queryFn:()=>api.list(page,archived)});
    const goals=listing.data?.content??[],pages=listing.data?.totalPages??0;
    // Khóa theo mục tiêu và trang: phản hồi muộn của mục tiêu trước không ghi đè mục đang xem.
    const historyQuery=useQuery({queryKey:['savings-goals','history',selected?.id,historyPage],queryFn:()=>api.history(selected!.id,historyPage),enabled:Boolean(selected)});
    const history:SavingsOperation[]=historyQuery.data?.content??[],historyPages=historyQuery.data?.totalPages??0;
    const operation = useRef<{
        key: string;
        fingerprint: string;
    } | null>(null);
    const mutation=useMutation({
        mutationFn:(fn:()=>Promise<unknown>)=>fn(),
        onSuccess:()=>{setError('');void client.invalidateQueries({queryKey:['savings-goals']});},
        onError:(e:unknown)=>setError(getApiErrorMessage(e,'Không thể xử lý. Vui lòng thử lại.')),
    });
    const busy=mutation.isPending;
    const mutate=(fn:()=>Promise<unknown>)=>{if(!busy)mutation.mutate(fn);};
    const startDraft=()=>setDraft({ title: '', currencyCode: 'VND', archived: false });
    const show = (g: SavingsGoal, p = 0) => { setSelected(g); setHistoryPage(p); };
    return <div className="min-w-0 space-y-5"><PageHeader title="Mục tiêu tiết kiệm"/><p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Chỉ để theo dõi, không trừ tiền trong ví.</p>{error && <p role="alert" className="text-red-700">{error}</p>}{listing.isError && <ErrorState title="Không tải được mục tiêu" message={getApiErrorMessage(listing.error,'Không tải được mục tiêu. Vui lòng thử lại.')} onRetry={()=>void listing.refetch()} retrying={listing.isFetching}/>}<div className="flex flex-wrap gap-4"><button disabled={busy} onClick={startDraft}>+ Tạo mục tiêu</button><label><input type="checkbox" checked={archived} onChange={e => { setArchived(e.target.checked); setPage(0); }}/> Đã lưu trữ</label></div>
 {draft && <form className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); void mutate(async () => { await api.save(draft); setDraft(null); }); }}><label>Tên mục tiêu<input required maxLength={160} className={input} value={draft.title ?? ''} onChange={e => setDraft({ ...draft, title: e.target.value })}/></label><label>Số tiền đích<input required type="number" min="0.01" max="1000000000000" step="0.01" className={input} value={draft.target ?? ''} onChange={e => setDraft({ ...draft, target: Number(e.target.value) })}/></label><label>Tiền tệ<input required pattern="[A-Za-z]{3}" disabled={!!draft.id} className={input} value={draft.currencyCode ?? 'VND'} onChange={e => setDraft({ ...draft, currencyCode: e.target.value.toUpperCase() })}/></label><label>Ngày mục tiêu<input type="date" className={input} value={draft.targetDate ?? ''} onChange={e => setDraft({ ...draft, targetDate: e.target.value || undefined })}/></label><label>Ghi chú<textarea maxLength={1000} className={input} value={draft.note ?? ''} onChange={e => setDraft({ ...draft, note: e.target.value })}/></label><div className="flex gap-4"><button disabled={busy}>Lưu mục tiêu</button><button type="button" onClick={() => setDraft(null)}>Hủy</button></div></form>}
 {listing.isLoading && <div className="grid gap-4 lg:grid-cols-2" role="status" aria-label="Đang tải mục tiêu">{[0, 1, 2, 3].map(i => <div key={i} className="space-y-3 rounded-2xl border bg-card p-4"><Skeleton className="h-5 w-1/2"/><Skeleton className="h-4 w-2/3"/><Skeleton className="h-2 w-full"/><Skeleton className="h-4 w-1/2"/></div>)}</div>}
 {listing.isSuccess && !goals.length && !draft && (archived ? <EmptyState compact title="Chưa có mục tiêu đã lưu trữ"/> : <EmptyState kind="progress" title="Chưa có mục tiêu tiết kiệm" description="Tạo mục tiêu đầu tiên để theo dõi tiến độ." actionLabel="Tạo mục tiêu đầu tiên" actionDisabled={busy} onAction={startDraft}/>)}
 <div className="grid gap-4 lg:grid-cols-2">{goals.map(g => <article key={g.id} className="space-y-3 rounded-2xl border bg-card p-4"><h2 className="font-bold">{g.title}</h2><p>{g.progress.toLocaleString('vi-VN')} / {g.target.toLocaleString('vi-VN')} {g.currencyCode}</p><progress className="w-full" max={g.target} value={Math.min(g.progress, g.target)}/><p>{Math.round(g.progress / g.target * 100)}% · {g.targetDate ?? 'Chưa đặt ngày'} · {g.note}</p><div className="flex flex-wrap gap-4"><button onClick={() => setDraft({ ...g })}>Sửa</button><button onClick={() => show(g)}>Ghi nhận / lịch sử</button>{!g.archived && <button disabled={busy} onClick={async () => { if (await confirm({ title: 'Lưu trữ mục tiêu?', description: `"${g.title}" sẽ chuyển vào lưu trữ. Lịch sử ghi nhận vẫn được giữ.`, confirmText: 'Lưu trữ' }))
        void mutate(() => api.archive(g)); }}>Lưu trữ</button>}</div></article>)}</div><PageNav page={page} pages={pages} busy={busy} onChange={setPage}/>
 {selected && <section className="space-y-4 rounded-2xl border bg-card p-4"><div className="flex justify-between"><h2>{selected.title}</h2><button onClick={() => setSelected(null)}>Đóng</button></div>{!selected.archived && <form className="grid gap-3 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); void mutate(async () => { const fingerprint = JSON.stringify([selected.id, type, amount, note]); if (operation.current?.fingerprint !== fingerprint)
        operation.current = { key: crypto.randomUUID(), fingerprint }; await api.record(selected.id, { operationId: operation.current.key, type, amount: Number(amount), currencyCode: selected.currencyCode, note }); operation.current = null; setAmount(''); setNote(''); setHistoryPage(0); }); }}><label>Thao tác<select className={input} value={type} onChange={e => setType(e.target.value as 'ADD' | 'RELEASE')}><option value="ADD">Tăng tiến độ</option><option value="RELEASE">Giảm tiến độ</option></select></label><label>Số tiền ({selected.currencyCode})<input required type="number" min="0.01" max="1000000000000" step="0.01" className={input} value={amount} onChange={e => setAmount(e.target.value)}/></label><label>Ghi chú đối soát<input maxLength={1000} className={input} value={note} onChange={e => setNote(e.target.value)}/></label><button disabled={busy}>Xác nhận ghi nhận — không chuyển tiền thật</button></form>}{historyQuery.isLoading ? <TableLoading rows={3} rowClassName="h-10" label="Đang tải lịch sử"/> : historyQuery.isError ? <ErrorState title="Không tải được lịch sử" message={getApiErrorMessage(historyQuery.error,'Không thể xử lý. Vui lòng thử lại.')} onRetry={()=>void historyQuery.refetch()} retrying={historyQuery.isFetching}/> : history.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có ghi nhận.</p> : <ul>{history.map(h => <li key={h.id} className="border-b py-3">{h.createdAt.replace('T', ' ')} · {h.type === 'ADD' ? '+' : '−'}{h.amount.toLocaleString('vi-VN')} {h.currencyCode} · {h.note}</li>)}</ul>}<div className="flex gap-4"><button disabled={historyPage === 0} onClick={() => show(selected, historyPage - 1)}>Lịch sử trước</button>{historyPage + 1}/{Math.max(1, historyPages)}<button disabled={historyPage + 1 >= historyPages} onClick={() => show(selected, historyPage + 1)}>Lịch sử sau</button></div></section>}
 </div>;
}
