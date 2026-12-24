import PageNav from '@/components/common/PageNav';
import PageHeader from '@/components/PageHeader';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import TableLoading from '@/components/common/TableLoading';
import { Skeleton } from '@/components/ui/skeleton';
import { getApiErrorMessage } from '@/lib/format';
import { personalTrackingApi as api, trackingPath, type TrackingEntry, type TrackingCheckin, type TrackingSection } from '../api/personaltracking.api';
import { progressPercent } from '@/lib/goal-progress';
import HabitHeatmap from '@/components/HabitHeatmap';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const fieldClass = 'w-full rounded-xl border border-emerald-100 bg-card p-3';
export default function PersonalTrackingPage({ section = 'goals', kind = 'BODY' }: {
    section?: TrackingSection;
    kind?: 'BODY' | 'WORKOUT';
}) {
    const path = trackingPath(section, kind);
    const confirm = useConfirm();
    const client = useQueryClient();
    const [page, setPage] = useState(0), [archived, setArchived] = useState(false), [error, setError] = useState(''), [draft, setDraft] = useState<Partial<TrackingEntry> | null>(null), [selected, setSelected] = useState<TrackingEntry | null>(null), [day, setDay] = useState(today()), [value, setValue] = useState(''), [note, setNote] = useState(''), [evidence, setEvidence] = useState(''), [from, setFrom] = useState(`${today().slice(0, 7)}-01`), [to, setTo] = useState(today()), [range, setRange] = useState({ from, to });
    const listing = useQuery({queryKey:['personal-tracking',path,page,archived],queryFn:()=>api.list(path,page,archived)});
    const items=listing.data?.content??[], pages=listing.data?.totalPages??0;
    // Khóa gồm mục đang chọn và khoảng ngày: phản hồi muộn của mục trước không ghi đè mục đang xem.
    const historyQuery = useQuery({queryKey:['personal-tracking',path,'history',selected?.id,range.from,range.to],queryFn:()=>api.history(path,selected!.id,range.from,range.to),enabled:Boolean(selected)});
    const history: TrackingCheckin[] = historyQuery.data ?? [];
    const title = section === 'habits' ? 'Thói quen' : section === 'recovery' ? 'Giấc ngủ & phục hồi' : kind === 'WORKOUT' ? 'Mục tiêu thành tích tập' : 'Mục tiêu cơ thể';
    const mutation = useMutation({
        mutationFn: (action: () => Promise<unknown>) => action(),
        onSuccess: () => {
            setError('');
            void client.invalidateQueries({ queryKey: ['personal-tracking'] });
            void client.invalidateQueries({ queryKey: ['habit-calendar'] });
        },
        onError: (e: unknown) => setError(getApiErrorMessage(e,'Không thể xử lý. Vui lòng thử lại.')),
    });
    const busy = mutation.isPending;
    const mutate = (action: () => Promise<unknown>) => { if (!busy) mutation.mutate(action); };
    const update = (key: keyof TrackingEntry, v: unknown) => setDraft(d => ({ ...d, [key]: v }));
    const startDraft = () => setDraft({ title: '', startDate: today(), weekdays: [], phases: [], archived: false });
    const removeCheckin = async (item: TrackingEntry, checkin: TrackingCheckin) => {
        if (await confirm({ title: 'Xóa ghi nhận?', description: `Ghi nhận ngày ${checkin.day} của "${item.title}" sẽ bị xóa; ngày đó trở lại trạng thái chưa ghi nhận.`, confirmText: 'Xóa', destructive: true }))
            mutate(() => api.removeCheckin(path, item.id, checkin.day));
    };
    const showHistory = (item: TrackingEntry) => {
        const same = selected?.id === item.id && range.from === from && range.to === to;
        setSelected(item); setRange({ from, to });
        if (same) void historyQuery.refetch();
    };
    return <div className="min-w-0 space-y-5"><PageHeader title={title} description={section === 'habits' ? 'Ghi nhận theo ngày Việt Nam, độc lập với việc cần làm. Không tự tạo công việc quá hạn.' : section === 'recovery' ? 'Nhập tay, hỗ trợ giấc ngủ qua nửa đêm. Bỏ trống đánh giá nếu chưa biết; không phải chẩn đoán y khoa.' : 'Theo dõi mốc mục tiêu; không tự thay đổi calo hồ sơ. Dữ liệu chưa ghi nhận không được xem là số 0.'}/>
 {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
 {listing.isError && <ErrorState title="Không tải được dữ liệu" message={getApiErrorMessage(listing.error,'Không tải được dữ liệu. Vui lòng thử lại.')} onRetry={()=>void listing.refetch()} retrying={listing.isFetching}/>}
 <div className="flex flex-wrap items-center gap-3"><button disabled={busy} className="rounded-xl bg-emerald-800 px-4 py-2 text-white" onClick={startDraft}>Thêm {title.toLowerCase()}</button><label className="flex min-h-10 items-center gap-2"><input type="checkbox" checked={archived} onChange={e => { setArchived(e.target.checked); setPage(0); }}/> Xem đã lưu trữ</label>{busy && <span role="status">Đang xử lý…</span>}</div>
 {draft && <form className="grid gap-4 rounded-2xl border bg-card p-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); void mutate(async () => { await api.save(path, draft); setDraft(null); }); }}>
 <label>Tên<input required maxLength={160} className={fieldClass} value={draft.title ?? ''} onChange={e => update('title', e.target.value)}/></label>
 <label>Ghi chú<textarea className={fieldClass} maxLength={2000} value={draft.note ?? ''} onChange={e => update('note', e.target.value)}/></label>
 {section !== 'recovery' && <label>Ngày bắt đầu<input required type="date" className={fieldClass} value={draft.startDate ?? today()} onChange={e => update('startDate', e.target.value)}/></label>}
 {section === 'goals' && <><label>Chỉ số (ví dụ: cân nặng, mức tạ)<input required maxLength={40} className={fieldClass} value={draft.metric ?? ''} onChange={e => update('metric', e.target.value)}/></label><label>Đơn vị (kg, cm, lần…)<input required maxLength={20} className={fieldClass} value={draft.unit ?? ''} onChange={e => update('unit', e.target.value)}/></label>{(['baseline', 'target'] as const).map(k => <label key={k}>{k === 'baseline' ? 'Số đo ban đầu' : 'Mục tiêu'}<input required type="number" step="0.001" className={fieldClass} value={draft[k] ?? ''} onChange={e => update(k, Number(e.target.value))}/></label>)}<label>Ngày mục tiêu<input type="date" className={fieldClass} value={draft.targetDate ?? ''} onChange={e => update('targetDate', e.target.value || undefined)}/></label><div className="space-y-2 sm:col-span-2"><h2>Giai đoạn (theo thứ tự ngày)</h2>{draft.phases?.map((p, i) => <div key={i} className="grid gap-2 sm:grid-cols-4"><input aria-label={`Tên giai đoạn ${i + 1}`} required className={fieldClass} value={p.title} placeholder="Tên giai đoạn" onChange={e => update('phases', draft.phases?.map((x, j) => j === i ? { ...x, title: e.target.value } : x))}/><input aria-label={`Ngày giai đoạn ${i + 1}`} required type="date" className={fieldClass} value={p.targetDate} onChange={e => update('phases', draft.phases?.map((x, j) => j === i ? { ...x, targetDate: e.target.value } : x))}/><input aria-label={`Đích giai đoạn ${i + 1}`} required type="number" step="0.001" className={fieldClass} value={p.target} onChange={e => update('phases', draft.phases?.map((x, j) => j === i ? { ...x, target: Number(e.target.value) } : x))}/><button type="button" onClick={() => update('phases', draft.phases?.filter((_, j) => i !== j))}>Xóa giai đoạn</button></div>)}<button type="button" onClick={() => update('phases', [...(draft.phases ?? []), { title: '', targetDate: today(), target: 0 }])}>+ Thêm giai đoạn</button></div></>}
 {section === 'habits' && <fieldset className="sm:col-span-2"><legend>Ngày thực hiện (để trống = mỗi ngày)</legend><div className="flex flex-wrap gap-4">{[1, 2, 3, 4, 5, 6, 7].map(d => <label key={d}><input type="checkbox" checked={draft.weekdays?.includes(d) ?? false} onChange={e => update('weekdays', e.target.checked ? [...(draft.weekdays ?? []), d] : draft.weekdays?.filter(x => x !== d))}/>{d === 7 ? 'Chủ nhật' : `Thứ ${d + 1}`}</label>)}</div></fieldset>}
 {section === 'recovery' && <>{(['sleepStart', 'sleepEnd'] as const).map(k => <label key={k}>{k === 'sleepStart' ? 'Bắt đầu ngủ' : 'Thức dậy'}<input required type="datetime-local" className={fieldClass} value={draft[k]?.slice(0, 16) ?? ''} onChange={e => update(k, e.target.value)}/></label>)}{(['quality', 'fatigue', 'soreness'] as const).map(k => <label key={k}>{{ quality: 'Chất lượng ngủ (1 kém → 5 tốt)', fatigue: 'Mệt mỏi (1 ít → 5 nhiều)', soreness: 'Đau cơ (1 ít → 5 nhiều)' }[k]}<input type="number" min={1} max={5} className={fieldClass} value={draft[k] ?? ''} onChange={e => update(k, e.target.value ? Number(e.target.value) : undefined)}/></label>)}</>}
 <div className="flex gap-4 sm:col-span-2"><button disabled={busy} className="rounded-xl bg-emerald-800 px-5 py-2 text-white">Lưu</button><button type="button" onClick={() => setDraft(null)}>Hủy</button></div></form>}
 {listing.isLoading && <div className="grid gap-4 lg:grid-cols-2" role="status" aria-label="Đang tải dữ liệu">{[0, 1, 2, 3].map(i => <div key={i} className="space-y-3 rounded-2xl border bg-card p-4"><Skeleton className="h-6 w-1/2"/><Skeleton className="h-4 w-3/4"/><Skeleton className="h-4 w-2/3"/><div className="flex gap-3"><Skeleton className="h-8 w-20"/><Skeleton className="h-8 w-20"/></div></div>)}</div>}
 <div className="grid gap-4 lg:grid-cols-2">{items.map(item => <article key={item.id} className="space-y-3 rounded-2xl border bg-card p-4"><h2 className="text-lg font-semibold">{item.title}</h2><p>{item.note}</p>{section === 'goals' && <><p>{item.baseline} → {item.target} {item.unit} · {item.targetDate ?? 'Chưa đặt ngày đích'}</p>{item.phases.map((p, i) => <p key={i}>Giai đoạn {i + 1}: {p.title} · {p.target} {item.unit} · {p.targetDate}</p>)}</>}{section === 'recovery' && <p>{item.sleepStart?.replace('T', ' ')} → {item.sleepEnd?.replace('T', ' ')}<br />Ngủ: {item.quality ?? 'Chưa biết'} · Mệt: {item.fatigue ?? 'Chưa biết'} · Đau cơ: {item.soreness ?? 'Chưa biết'}</p>}{section === 'habits' && <p>{item.weekdays.length ? item.weekdays.map(d => d === 7 ? 'CN' : `T${d + 1}`).join(', ') : 'Mỗi ngày'}</p>}<div className="flex flex-wrap gap-4"><button disabled={busy} onClick={() => setDraft({ ...item })}>Chỉnh sửa</button>{!archived && <button disabled={busy} onClick={async () => { if (await confirm({ title: 'Lưu trữ mục này?', description: `"${item.title}" sẽ chuyển vào lưu trữ. Lịch sử vẫn được giữ.`, confirmText: 'Lưu trữ' }))
        void mutate(() => api.archive(path, item)); }}>Lưu trữ</button>}{section !== 'recovery' && <button onClick={() => showHistory(item)}>Ghi nhận / lịch sử</button>}</div></article>)}</div>
 {listing.isSuccess && !items.length && !draft && (archived ? <EmptyState compact title="Chưa có mục đã lưu trữ"/> : <EmptyState kind={section === 'habits' ? 'calendar' : 'progress'} title="Chưa có dữ liệu" description="Thêm mục đầu tiên để bắt đầu." actionLabel="Thêm mục đầu tiên" actionDisabled={busy} onAction={startDraft}/>)}<PageNav page={page} pages={pages} busy={busy} onChange={setPage}/>
 {selected && <section className="space-y-4 rounded-2xl border bg-card p-4"><div className="flex justify-between"><h2 className="font-bold">{selected.title}: ghi nhận & lịch sử</h2><button onClick={() => setSelected(null)}>Đóng</button></div><form className="flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); showHistory(selected); }}><label>Từ<input required type="date" className={fieldClass} value={from} onChange={e => setFrom(e.target.value)}/></label><label>Đến<input required type="date" className={fieldClass} value={to} onChange={e => setTo(e.target.value)}/></label><button>Xem lịch sử</button></form>{!selected.archived && <form className="grid gap-3 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); void mutate(() => api.checkin(path, selected.id, day, { status: 'DONE', value: value ? Number(value) : undefined, note, evidence })); }}><label>Ngày ghi nhận<input required type="date" max={today()} className={fieldClass} value={day} onChange={e => setDay(e.target.value)}/></label>{section === 'goals' && <label>Giá trị ({selected.unit})<input required type="number" step="0.001" className={fieldClass} value={value} onChange={e => setValue(e.target.value)}/></label>}<label>Ghi chú<input maxLength={1000} className={fieldClass} value={note} onChange={e => setNote(e.target.value)}/></label>{section === 'goals' && <label>Minh chứng (mã buổi tập / ghi chú số đo)<input maxLength={500} className={fieldClass} value={evidence} onChange={e => setEvidence(e.target.value)}/></label>}<button disabled={busy} className="rounded-xl bg-emerald-800 p-3 text-white">{section === 'habits' ? 'Đã thực hiện' : 'Lưu số đo'}</button>{section === 'habits' && <button type="button" disabled={busy} onClick={() => void mutate(() => api.checkin(path, selected.id, day, { status: 'SKIPPED', note }))}>Bỏ qua ngày này</button>}</form>}
 {section === 'goals' && history.length > 0 && (() => { const current = history[history.length - 1].value; const percent = current === undefined ? 0 : progressPercent(selected.baseline ?? 0, selected.target ?? 0, current); return <div><p>Tiến độ theo số đo gần nhất: {percent.toFixed(0)}%</p><progress className="w-full" max={100} value={percent}/></div>; })()}
 {section==='habits'&&<HabitHeatmap id={selected.id} from={from} to={to} revision={history.map(h=>`${h.id}:${h.status}`).join('|')}/>}
 {historyQuery.isLoading ? <TableLoading rows={3} rowClassName="h-9" label="Đang tải lịch sử"/> : historyQuery.isError ? <ErrorState title="Không tải được lịch sử" message={getApiErrorMessage(historyQuery.error,'Không thể xử lý. Vui lòng thử lại.')} onRetry={()=>void historyQuery.refetch()} retrying={historyQuery.isFetching}/> : <><ul className="space-y-2">{history.map(h => <li key={h.id} className="border-b py-2">{h.day} · {h.status === 'DONE' ? 'Đã thực hiện' : h.status === 'SKIPPED' ? 'Bỏ qua' : `${h.value} ${selected.unit}`} {h.note} {h.evidence && `· Minh chứng: ${h.evidence}`}{!selected.archived && <button type="button" disabled={busy} className="ml-2 min-h-9 rounded-lg px-2 text-sm text-red-600 hover:bg-red-50" aria-label={`Xóa ghi nhận ngày ${h.day}`} onClick={() => void removeCheckin(selected, h)}>Xóa</button>}</li>)}</ul>{!history.length && <p className="text-sm text-muted-foreground">Chưa ghi nhận trong khoảng này, không xem là số 0.</p>}</>}</section>}
 </div>;
}
