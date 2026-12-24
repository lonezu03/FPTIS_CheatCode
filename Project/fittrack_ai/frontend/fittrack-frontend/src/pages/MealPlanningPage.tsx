import PageNav from '@/components/common/PageNav';
import { useRef, useState, type FormEvent } from 'react';
import { useConfirm } from '@/components/common/ConfirmDialog';
import axios from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import TableLoading from '@/components/common/TableLoading';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate } from '@/lib/format';
import { mondayOf, planningDateText as dateText, planningPlus as plus } from '@/lib/meal-planning-dates';
import { getNutritionConvenience, searchNutritionFoods, type ServingUnit } from '@/api/nutrition.api';
import { addGrocery, checkGrocery, consumePlannedMeal, copyMealWeek, deleteGrocery, getGroceries, getMealWeekSummary, listPlannedMeals, regenerateGroceries, removePlannedMeal, savePlannedMeal, type PlannedMeal, type PlannedMealInput } from '@/api/meal-planning.api';

const types: Record<string, string> = { BREAKFAST: 'Bữa sáng', LUNCH: 'Bữa trưa', DINNER: 'Bữa tối', SNACK: 'Bữa phụ' };
const units: Record<string, string> = { SERVING: 'khẩu phần', GRAM: 'g', ML: 'ml' };
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const weekText = (monday: string) => `${monday.slice(8)}/${monday.slice(5, 7)} – ${plus(monday, 6).slice(8)}/${plus(monday, 6).slice(5, 7)}`;
function message(error: unknown) { return axios.isAxiosError(error) ? error.response?.data?.message || 'Không kết nối được máy chủ. Dữ liệu đang nhập vẫn được giữ.' : 'Không lưu được dữ liệu'; }
type DraftItem = { foodId: string; foodName: string; servingAmount: number; servingUnit: ServingUnit };

export default function MealPlanningPage() {
  const confirm = useConfirm();
  const client = useQueryClient();
  const [week, setWeek] = useState(() => mondayOf(dateText(new Date())));
  const [page, setPage] = useState(0);
  const [target, setTarget] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PlannedMeal | null>(null);
  const [form, setForm] = useState<PlannedMealInput>({ date: week, mealType: 'BREAKFAST', name: '' });
  const [items, setItems] = useState<DraftItem[]>([]);
  const [search, setSearch] = useState('');
  const [searchPage, setSearchPage] = useState(0);
  const [manual, setManual] = useState({ name: '', amount: 1, unit: 'phần' });
  const copyIds = useRef<Record<string, string>>({});
  const meals = useQuery({ queryKey: ['meal-planning', week, page], queryFn: () => listPlannedMeals(week, plus(week, 6), page) });
  const groceries = useQuery({ queryKey: ['groceries', week], queryFn: () => getGroceries(week) });
  const summary = useQuery({ queryKey: ['meal-planning', 'summary', week], queryFn: () => getMealWeekSummary(week) });
  const convenience = useQuery({ queryKey: ['nutrition-convenience'], queryFn: getNutritionConvenience, enabled: open });
  const foods = useQuery({ queryKey: ['planning-foods', search, searchPage], queryFn: () => searchNutritionFoods(search, searchPage), enabled: open && !form.collectionId });
  const mutation = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: () => { void client.invalidateQueries({ queryKey: ['meal-planning'] }); void client.invalidateQueries({ queryKey: ['groceries'] }); void client.invalidateQueries({ queryKey: ['nutrition'] }); },
    onError: (error) => toast.error(message(error)),
  });
  const run = (action: () => Promise<unknown>) => mutation.mutate(action);
  const version = groceries.data?.version ?? 0;
  const busy = mutation.isPending;
  const today = dateText(new Date());
  const showWeek = (value: string) => { setWeek(value); setPage(0); };
  const start = (meal?: PlannedMeal, date = today >= week && today <= plus(week, 6) ? today : week) => {
    setEditing(meal ?? null); setForm(meal ? { version: meal.version, date: meal.date, mealType: meal.mealType, name: meal.name, notes: meal.notes ?? '' } : { date, mealType: 'BREAKFAST', name: '', servings: 1 });
    setItems(meal?.items.map(i => ({ foodId: i.foodId, foodName: i.foodName, servingAmount: i.servingAmount, servingUnit: i.servingUnit })) ?? []); setOpen(true);
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!form.collectionId && !items.length) { toast.error('Chọn ít nhất một thực phẩm'); return; }
    run(async () => { await savePlannedMeal({ ...form, items: items.map(({ foodId, servingAmount, servingUnit }) => ({ foodId, servingAmount, servingUnit })) }, editing?.id); setOpen(false); toast.success('Đã lưu bữa ăn dự kiến, chưa ghi vào nhật ký'); });
  };
  const copyTo = async (to: string) => {
    if (!(await confirm({ title: 'Sao chép thực đơn?', description: `Từ tuần ${weekText(week)} sang tuần ${weekText(to)}. Các bữa đã có ở tuần đó được giữ nguyên.`, confirmText: 'Sao chép' }))) return;
    const key = `${week}/${to}`; copyIds.current[key] ??= crypto.randomUUID();
    run(async () => { await copyMealWeek(week, to, copyIds.current[key]); setTarget(''); toast.success(`Đã sao chép sang tuần ${weekText(to)}`, { action: { label: 'Xem', onClick: () => showWeek(to) } }); });
  };
  const planned = meals.data?.content ?? [];
  const weekDays = (meals.data?.totalPages ?? 0) > 1 ? [] : Array.from({ length: 7 }, (_, index) => plus(week, index));
  const days = [...new Set([...weekDays, ...planned.map(meal => meal.date)])].sort();
  const shopping = [...(groceries.data?.items ?? [])].sort((a, b) => Number(a.checked) - Number(b.checked));
  const bought = shopping.filter(item => item.checked).length;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><PageHeader title="Thực đơn tuần & mua thực phẩm" /><Button onClick={() => start()}><Plus className="size-4" />Thêm bữa</Button></div>
    <div className="space-y-2 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Tuần trước" onClick={() => showWeek(plus(week, -7))}><ChevronLeft className="size-4" /></Button>
        <p className="min-w-32 text-center font-semibold" aria-live="polite">{weekText(week)}</p>
        <Button variant="outline" size="icon" aria-label="Tuần sau" onClick={() => showWeek(plus(week, 7))}><ChevronRight className="size-4" /></Button>
        {week !== mondayOf(today) && <Button variant="outline" onClick={() => showWeek(mondayOf(today))}>Tuần này</Button>}
      </div>
      {planned.length > 0 && <details><summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold">Sao chép thực đơn tuần này</summary>
        <div className="flex flex-wrap items-end gap-3 pt-1">
          <Button variant="outline" disabled={busy} onClick={() => void copyTo(plus(week, 7))}>Sang tuần sau</Button>
          <label className="text-sm">Hoặc tuần có ngày<Input type="date" value={target} onChange={e => setTarget(e.target.value)} /></label>
          <Button variant="outline" disabled={busy || !target || mondayOf(target) === week} onClick={() => void copyTo(mondayOf(target))}>Sao chép</Button>
        </div></details>}
    </div>
    <section className="space-y-2 rounded-2xl border bg-emerald-50 p-4"><h2 className="font-semibold">Dự kiến cả tuần</h2>
      {summary.data ? <><p>{summary.data.plannedMealCount} bữa · {summary.data.totals.calories.toFixed(0)} kcal · {summary.data.totals.protein.toFixed(0)} g đạm · {summary.data.totals.carbs.toFixed(0)} g tinh bột · {summary.data.totals.fat.toFixed(0)} g béo</p></> : summary.isError ? <ErrorState title="Không tải được tổng tuần" message={message(summary.error)} retryLabel="Tải lại tổng tuần" onRetry={() => void summary.refetch()} retrying={summary.isFetching} /> : <div className="space-y-2" role="status" aria-label="Đang tổng hợp kế hoạch"><Skeleton className="h-5 w-3/4 bg-emerald-100" /><Skeleton className="h-4 w-1/2 bg-emerald-100" /></div>}
    </section>
    {meals.isPending && <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Đang tải thực đơn">{[0, 1, 2].map(i => <div key={i} className="space-y-3 rounded-2xl border bg-card p-4"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-5 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /><div className="flex gap-2"><Skeleton className="h-8 w-20" /><Skeleton className="h-8 w-14" /></div></div>)}</div>}
    {meals.isError && <ErrorState title="Không tải được thực đơn" message={message(meals.error)} onRetry={() => void meals.refetch()} retrying={meals.isFetching} />}
    {meals.data?.totalElements === 0 && <EmptyState compact kind="food" title="Chưa có bữa nào trong tuần này." description="Thêm thực phẩm, lấy bữa đã lưu hoặc sao chép từ tuần khác." actionLabel="Thêm bữa đầu tiên" actionDisabled={busy} onAction={() => start()} />}
    {planned.length > 0 && <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{days.map(day => {
      const rows = planned.filter(meal => meal.date === day).sort((a, b) => Object.keys(types).indexOf(a.mealType) - Object.keys(types).indexOf(b.mealType));
      return <section key={day} aria-label={formatDate(day)} className={`space-y-2 rounded-2xl border bg-card p-3 sm:p-4 ${day === today ? 'border-emerald-400' : ''}`}>
        <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{formatDate(day)}{day === today && <span className="ml-2 text-xs font-medium text-emerald-700">Hôm nay</span>}</h2><Button size="icon" variant="ghost" aria-label={`Thêm bữa ${formatDate(day)}`} onClick={() => start(undefined, day)}><Plus className="size-4" /></Button></div>
        {rows.length === 0 && <p className="text-sm text-muted-foreground">Chưa có bữa nào.</p>}
        {rows.map(meal => <article className="space-y-2 rounded-xl border p-3" key={meal.id}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0"><p className="text-xs text-muted-foreground">{types[meal.mealType]}</p><h3 className="font-medium break-words">{meal.name}</h3></div>
            {!meal.loggedMealId && <div className="flex shrink-0">
              <Button size="icon" variant="ghost" disabled={busy} aria-label={`Sửa ${meal.name}`} onClick={() => start(meal)}><Pencil className="size-4" /></Button>
              <Button size="icon" variant="ghost" className="text-red-700" disabled={busy} aria-label={`Xóa ${meal.name}`} onClick={async () => { if (await confirm({ title: 'Xóa bữa dự kiến?', description: `Bữa "${meal.name}" ngày ${formatDate(meal.date)} sẽ bị xóa khỏi kế hoạch.`, confirmText: 'Xóa', destructive: true })) run(() => removePlannedMeal(meal)); }}><Trash2 className="size-4" /></Button>
            </div>}
          </div>
          <p className="text-sm break-words text-muted-foreground">{meal.items.map(item => `${item.foodName} ${number.format(item.servingAmount)} ${units[item.servingUnit]}`).join(', ')}</p>
          {meal.notes && <p className="text-sm break-words">{meal.notes}</p>}
          <p className="text-xs text-muted-foreground">{meal.totals.calories.toFixed(0)} kcal · {meal.totals.protein.toFixed(0)} g đạm · {meal.totals.carbs.toFixed(0)} g tinh bột · {meal.totals.fat.toFixed(0)} g béo</p>
          {meal.loggedMealId ? <p className="text-sm font-medium text-primary">Đã ghi nhật ký</p>
            : meal.date <= today && <Button size="sm" className="min-h-10" disabled={busy} onClick={async () => { if (await confirm({ title: 'Ghi bữa này vào nhật ký?', description: `Chỉ xác nhận khi đã ăn toàn bộ "${meal.name}". Dinh dưỡng được tính lại theo kho thực phẩm hiện tại nên có thể khác số dự kiến. Mỗi bữa chỉ ghi một lần.`, confirmText: 'Đã ăn, ghi nhật ký' })) run(() => consumePlannedMeal(meal)); }}>Đã ăn → ghi nhật ký</Button>}
        </article>)}
      </section>;
    })}</div>}
    <PageNav page={page} pages={meals.data?.totalPages ?? 0} busy={meals.isFetching} onChange={setPage} />
    <section className="space-y-3 rounded-2xl border bg-card p-4"><h2 className="text-xl font-semibold">Danh sách mua thực phẩm{shopping.length > 0 && <span className="ml-2 text-sm font-normal text-muted-foreground">Đã mua {bought}/{shopping.length}</span>}</h2>
      {groceries.isError ? <ErrorState title="Không tải được danh sách mua" message={message(groceries.error)} onRetry={() => void groceries.refetch()} retrying={groceries.isFetching} /> : <>
        <Button variant="outline" disabled={busy || groceries.isPending} onClick={() => run(() => regenerateGroceries(week, version))}>{shopping.length ? 'Cập nhật theo thực đơn' : 'Tạo từ thực đơn cả tuần'}</Button>
        {groceries.isPending && <TableLoading rows={3} rowClassName="h-14" label="Đang tải danh sách mua" />}
        {groceries.data?.items.length === 0 && <EmptyState compact kind="food" title="Chưa có mục cần mua." />}
        <div className="max-h-96 overflow-y-auto space-y-2">{shopping.map(item => <div key={item.id} className="flex items-center gap-3 rounded-xl border px-3 py-1.5">
          <input type="checkbox" className="size-5 shrink-0 accent-emerald-700" aria-label={`Đã mua ${item.name}`} checked={item.checked} disabled={busy} onChange={e => run(() => checkGrocery(week, version, item, e.target.checked))} />
          <div className="min-w-0 flex-1"><span className={item.checked ? 'line-through' : ''}>{item.name} · {Number(item.amount.toFixed(3))} {units[item.unit] ?? item.unit}</span><p className="text-xs text-muted-foreground">{item.manual ? 'Tự thêm' : item.stale ? 'Đã mua, thực đơn đã đổi: kiểm tra lại số lượng' : 'Từ thực đơn'}</p></div>
          <Button size="icon" variant="ghost" className="text-red-700" aria-label={`Xóa ${item.name}`} disabled={busy} onClick={() => run(() => deleteGrocery(week, version, item.id))}><Trash2 className="size-4" /></Button>
        </div>)}</div>
        <form className="grid grid-cols-2 gap-2 sm:grid-cols-4" onSubmit={e => { e.preventDefault(); run(async () => { await addGrocery(week, version, manual.name, manual.amount, manual.unit); setManual({ name: '', amount: 1, unit: 'phần' }); }); }}>
          <label className="col-span-2 sm:col-span-1">Tên mục tự thêm<Input required maxLength={160} value={manual.name} onChange={e => setManual({ ...manual, name: e.target.value })} /></label>
          <label>Số lượng<Input required type="number" min="0.001" max="1000000" step="any" value={manual.amount} onChange={e => setManual({ ...manual, amount: Number(e.target.value) })} /></label>
          <label>Đơn vị<Input required maxLength={30} value={manual.unit} onChange={e => setManual({ ...manual, unit: e.target.value })} /></label>
          <Button className="col-span-2 self-end sm:col-span-1" disabled={busy || groceries.isPending}>Thêm mục mua</Button>
        </form>
      </>}
    </section>
    <Dialog open={open} onOpenChange={v => { if (!busy) setOpen(v); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>{editing ? 'Sửa bữa dự kiến' : 'Thêm bữa dự kiến'}</DialogTitle><DialogDescription>Chỉ là dự kiến, chưa tính là đã ăn.</DialogDescription></DialogHeader>
      <form onSubmit={save} className="space-y-4"><div className="grid gap-3 sm:grid-cols-2">
        <label>Ngày dự kiến<Input required type="date" min="2000-01-01" max="2100-12-31" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></label>
        <label>Loại bữa<select className="h-10 w-full rounded-xl border px-3" value={form.mealType} onChange={e => setForm({ ...form, mealType: e.target.value })}>{Object.entries(types).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
        <label>Tên bữa<Input required maxLength={160} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
        <label>Ghi chú<Input maxLength={1000} value={form.notes ?? ''} onChange={e => setForm({ ...form, notes: e.target.value })} /></label>
      </div>
      <label className="block">Lấy từ bữa ăn / công thức đã lưu<select className="h-10 w-full rounded-xl border px-3" value={form.collectionId ?? ''} onChange={e => setForm({ ...form, collectionId: e.target.value || undefined })}><option value="">Chọn thực phẩm riêng</option>{[...(convenience.data?.savedMeals ?? []), ...(convenience.data?.recipes ?? [])].map(c => <option key={c.id} value={c.id}>{c.name} · {c.caloriesPerServing.toFixed(0)} kcal/phần</option>)}</select></label>
      {convenience.isError && <p role="alert">Không tải được bữa đã lưu. Bạn vẫn có thể chọn thực phẩm riêng.</p>}
      {form.collectionId ? <label className="block">Số khẩu phần cần lên kế hoạch<Input required type="number" min="0.001" max="1000" step="any" value={form.servings ?? 1} onChange={e => setForm({ ...form, servings: Number(e.target.value) })} /></label> : <>
        <label className="block">Tìm thực phẩm<Input value={search} onChange={e => { setSearch(e.target.value); setSearchPage(0); }} placeholder="Tên món…" /></label>
        {foods.isError && <p role="alert">{message(foods.error)}</p>}
        <div className="grid max-h-40 grid-cols-1 overflow-y-auto gap-2 sm:grid-cols-2">{foods.data?.content.map(f => <Button type="button" key={f.id} variant="outline" className="h-auto whitespace-normal justify-start py-2" disabled={items.length >= 100} onClick={() => setItems(current => [...current, { foodId: f.id, foodName: f.name, servingAmount: 1, servingUnit: 'SERVING' }])}>+ {f.name} · {f.unit}</Button>)}</div>
        <div className="flex gap-2"><Button type="button" size="sm" variant="outline" disabled={!searchPage || foods.isFetching} onClick={() => setSearchPage(p => p - 1)}>Trang trước</Button><Button type="button" size="sm" variant="outline" disabled={foods.isFetching || !foods.data || foods.data.last} onClick={() => setSearchPage(p => p + 1)}>Trang sau</Button></div>
        <div className="space-y-3">{items.map((item, index) => <div key={index} className="grid grid-cols-2 gap-2 rounded-xl border p-3 sm:grid-cols-4"><p className="col-span-2 font-medium sm:col-span-1">{item.foodName}</p><label>Số lượng<Input required aria-label={`Số lượng ${item.foodName}`} type="number" step="any" min="0.001" max="100000" value={item.servingAmount} onChange={e => setItems(current => current.map((v, i) => i === index ? { ...v, servingAmount: Number(e.target.value) } : v))} /></label><label>Đơn vị<select className="h-10 w-full rounded-xl border" value={item.servingUnit} onChange={e => setItems(current => current.map((v, i) => i === index ? { ...v, servingUnit: e.target.value as ServingUnit } : v))}>{Object.entries(units).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><Button type="button" variant="destructive" className="self-end" onClick={() => setItems(current => current.filter((_, i) => i !== index))}>Bỏ món</Button></div>)}</div>
      </>}
      <Button disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu kế hoạch'}</Button></form>
    </DialogContent></Dialog>
  </div>;
}
