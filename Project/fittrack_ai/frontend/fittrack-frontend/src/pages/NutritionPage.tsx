import { useEffect, useMemo, useRef, useState } from "react";
import { useConfirm } from "@/components/common/ConfirmDialog";
import { useSearchParams } from "react-router-dom";
import { useAuthStore } from "@/store/auth.store";
import { readConvenience, writeConvenience } from "@/lib/convenience-storage";
import axios from "axios";
import { resolveApiAssetUrl } from '@/api/axios';
import { useMutation, useQuery, useQueries, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  addWaterLog,
  createMealLog,
  deleteMealLog,
  searchNutritionFoods,
  getNutritionFood,
  getNutritionDiary,
  getMealLogsPage,
  getNutritionConvenience,
  logNutritionCollection,
  saveNutritionCollection,
  setFoodFavorite,
  getFoodByBarcode,
  analyzeFoodPhoto,
  updateMealLog,
  updateNutritionDayStatus,
  type Food,
  type MealLog,
  type NutritionDayStatus,
  type ServingUnit,
} from "../api/nutrition.api";
import { toLocalDateInput } from "../lib/format";
import { csvDate, csvFileDate, downloadCsv } from "@/lib/csv";
import {
  NUTRITION_EXPORT_PAGE_SIZE,
  collectMealLogsInRange,
  copyableMeals,
  exportRangeError,
  mealCopyPayloads,
  mealItemCsvColumns,
  mealItemRows,
  type MealLogPayload,
} from "@/features/nutrition/nutrition-utils";

import PageHeader from "../components/PageHeader";
import EmptyState from "../components/common/EmptyState";
import ErrorState from "../components/common/ErrorState";
import PageLoading from "../components/common/PageLoading";
import { CATALOG_STALE_MS } from "@/lib/query-times";
import { Skeleton } from "@/components/ui/skeleton";
import FormField from "../components/common/FormField";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { BookmarkPlus, Camera, Check, ChevronLeft, ChevronRight, Copy, Download, Droplets, Heart, LockKeyhole, Plus, ScanLine, Trash2, Utensils } from "lucide-react";

type MealDraftItem = {
  foodId: string;
  amount: number;
  unit: ServingUnit;
};
type PhotoMatch = { name: string; estimatedGrams: number | null; calories: number | null; foodId: string };
function isMealDraft(value: unknown): value is MealDraftItem[] {
  return Array.isArray(value) && value.length <= 200 && value.every(item => item && typeof item.foodId === "string" && Number.isFinite(item.amount) && item.amount > 0 && ["SERVING", "GRAM", "ML"].includes(item.unit));
}
function normalizeFoodName(value: string) { return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").trim(); }

const mealTypes = ["BREAKFAST", "LUNCH", "DINNER", "SNACK"] as const;
const mealLabels: Record<string, string> = {
  BREAKFAST: "Bữa sáng",
  LUNCH: "Bữa trưa",
  DINNER: "Bữa tối",
  SNACK: "Ăn phụ",
};
const statusMeta: Record<NutritionDayStatus, { label: string; className: string; hint: string }> = {
  COMPLETE: { label: "Đã ghi đầy đủ", className: "bg-emerald-100 text-emerald-800", hint: "Ngày này được dùng cho báo cáo và khuyến nghị." },
  PARTIAL: { label: "Ghi chưa đầy đủ", className: "bg-amber-100 text-amber-800", hint: "Ngày này bị loại khỏi đánh giá lượng ăn." },
  UNLOGGED: { label: "Chưa ghi", className: "bg-slate-100 text-slate-700", hint: "Chưa có dữ liệu dinh dưỡng trong ngày." },
  FASTING: { label: "Ngày nhịn ăn", className: "bg-blue-100 text-blue-800", hint: "Ngày nhịn ăn có chủ đích được tính là đã xác nhận." },
};

export default function NutritionPage() {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [date, setDate] = useState(toLocalDateInput());
  const [editor, setEditor] = useState<{ mealType: string; log?: MealLog; draftItems?: MealDraftItem[] } | null>(() => searchParams.get("action") === "new" ? { mealType: "BREAKFAST" } : null);
  const [waterAmount, setWaterAmount] = useState(350);
  const [quickMealType, setQuickMealType] = useState<string>("BREAKFAST");

  const diaryQuery = useQuery({
    queryKey: ["nutrition-diary", date],
    queryFn: () => getNutritionDiary(date),
  });
  const convenienceQuery = useQuery({ queryKey: ["nutrition-convenience"], queryFn: getNutritionConvenience });
  const previousDate = shiftDate(date, -1);
  const previousDiary = useQuery({ queryKey: ["nutrition-diary", previousDate], queryFn: () => getNutritionDiary(previousDate) });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["nutrition-diary"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard-today"] }),
      queryClient.invalidateQueries({ queryKey: ["health-summary"] }),
      queryClient.invalidateQueries({ queryKey: ["weekly-report"] }),
      queryClient.invalidateQueries({ queryKey: ["weekly-recommendations"] }),
      queryClient.invalidateQueries({ queryKey: ["achievements"] }),
      queryClient.invalidateQueries({ queryKey: ["nutrition-convenience"] }),
    ]);
  };

  const statusMutation = useMutation({
    mutationFn: (status: NutritionDayStatus) => updateNutritionDayStatus(date, status),
    onSuccess: refresh,
    onError: showMutationError("Không thể cập nhật trạng thái ngày"),
  });
  const waterMutation = useMutation({
    mutationFn: (amount: number) => addWaterLog(amount, date),
    onSuccess: async () => {
      toast.success("Đã ghi lượng nước");
      await refresh();
    },
    onError: showMutationError("Không thể ghi lượng nước"),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteMealLog,
    onSuccess: async () => {
      toast.success("Đã xóa bữa ăn");
      await refresh();
    },
    onError: showMutationError("Không thể xóa bữa ăn"),
  });
  const favoriteMutation = useMutation({ mutationFn: ({ id, favorite }: { id: string; favorite: boolean }) => setFoodFavorite(id, favorite), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["nutrition-convenience"] }), onError: showMutationError("Không thể cập nhật món yêu thích") });
  const today = toLocalDateInput();
  const previousLabel = date === today ? "hôm qua" : `ngày ${csvDate(previousDate)}`;
  const repeatMutation = useMutation({
    mutationFn: async ({ payloads }: { payloads: MealLogPayload[]; itemCount: number }) => {
      for (const payload of payloads) await createMealLog(payload);
    },
    onSuccess: (_data, { itemCount }) => { toast.success(`Đã ghi ${itemCount} món giống ${previousLabel}`); },
    onError: showMutationError("Không thể ghi lại bữa. Kiểm tra nhật ký trước khi thử lại."),
    onSettled: refresh,
  });
  const repeatMeal = async (mealType: string) => {
    const source = copyableMeals(previousDiary.data?.meals ?? [], mealType);
    if (!source.length) return;
    const itemCount = source.reduce((sum, meal) => sum + meal.items.length, 0);
    const existing = diaryQuery.data?.meals.filter((meal) => meal.mealType === mealType).length ?? 0;
    const names = [...new Set(source.flatMap((meal) => meal.items.map((item) => item.foodName)))];
    const ok = await confirm({
      title: `Ghi ${mealLabels[mealType].toLowerCase()} giống ${previousLabel}?`,
      description: `${itemCount} món sẽ được ghi vào ngày ${csvDate(date)}: ${names.slice(0, 5).join(", ")}${names.length > 5 ? "…" : ""}.${existing ? " Các món đã ghi của bữa này vẫn giữ nguyên." : ""}`,
      confirmText: `Ghi ${itemCount} món`,
    });
    if (ok) repeatMutation.mutate({ payloads: mealCopyPayloads(source, date), itemCount });
  };
  const [exportFrom, setExportFrom] = useState(() => shiftDate(toLocalDateInput(), -29));
  const [exportTo, setExportTo] = useState(() => toLocalDateInput());
  const [exporting, setExporting] = useState(false);
  const exportError = exportRangeError(exportFrom, exportTo);
  const exportDiary = async () => {
    if (exportError) return;
    setExporting(true);
    try {
      const { logs, truncated } = await collectMealLogsInRange((page) => getMealLogsPage(undefined, page, NUTRITION_EXPORT_PAGE_SIZE), exportFrom, exportTo);
      const rows = mealItemRows(logs);
      if (!rows.length) { toast.info("Không có món nào trong khoảng ngày đã chọn."); return; }
      downloadCsv(`nhat-ky-an-${csvFileDate(exportFrom)}-${csvFileDate(exportTo)}`, rows, mealItemCsvColumns);
      if (truncated) toast.warning(`Nhật ký quá dài nên chỉ xuất được ${rows.length} món, từ ngày ${csvDate(logs[0]?.logDate)}. Hãy chọn khoảng ngắn hơn để xuất phần trước đó.`);
      else toast.success(`Đã xuất ${rows.length} món.`);
    } catch (error) {
      showMutationError("Không xuất được nhật ký ăn uống.")(error);
    } finally {
      setExporting(false);
    }
  };
  const logCollectionMutation = useMutation({ mutationFn: (id: string) => logNutritionCollection(id, { mealType: quickMealType, logDate: date, servings: 1 }), onSuccess: async () => { toast.success("Đã thêm cả bữa vào nhật ký"); await refresh(); }, onError: showMutationError("Không thể thêm bữa đã lưu") });

  if (diaryQuery.isLoading) return <PageLoading />;
  if (diaryQuery.isError || !diaryQuery.data) {
    return <ErrorState title="Không thể tải nhật ký ăn uống" message="Vui lòng thử lại." onRetry={() => void diaryQuery.refetch()} retrying={diaryQuery.isFetching} />;
  }

  const diary = diaryQuery.data;
  const status = statusMeta[diary.status];

  return (
    <div className="space-y-5">
      <PageHeader title="Nhật ký ăn uống" />

      {convenienceQuery.data && (convenienceQuery.data.recentFoods.length > 0 || convenienceQuery.data.savedMeals.length > 0) && <Card><CardHeader className="flex flex-row items-center justify-between gap-3"><div><CardTitle>Ghi nhanh</CardTitle><p className="mt-1 text-xs text-muted-foreground">Món gần đây, yêu thích và bữa đã lưu của bạn.</p></div><select className="h-10 rounded-md border bg-background px-3 text-sm" aria-label="Bữa để ghi nhanh" value={quickMealType} onChange={(event) => setQuickMealType(event.target.value)}>{mealTypes.map(type => <option key={type} value={type}>{mealLabels[type]}</option>)}</select></CardHeader><CardContent className="space-y-4">{convenienceQuery.data.savedMeals.length > 0 && <div><p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Bữa đã lưu</p><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{convenienceQuery.data.savedMeals.map(collection => <button key={collection.id} disabled={logCollectionMutation.isPending} onClick={() => logCollectionMutation.mutate(collection.id)} className="rounded-xl border p-3 text-left transition hover:border-emerald-400 hover:bg-emerald-50"><p className="font-semibold">{collection.name}</p><p className="mt-1 text-xs text-muted-foreground">{Math.round(collection.caloriesPerServing)} kcal · P {Math.round(collection.proteinPerServing)}g · {collection.items.length} món</p><span className="mt-2 inline-flex items-center text-xs font-semibold text-emerald-700"><Plus className="mr-1 size-3" /> Thêm cả bữa</span></button>)}</div></div>}<div><p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Gần đây</p><div className="flex gap-2 overflow-x-auto pb-1">{convenienceQuery.data.recentFoods.map(shortcut => <div key={shortcut.food.id} className="flex min-w-48 items-center gap-2 rounded-xl border px-3 py-2"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{shortcut.food.name}</p><p className="text-xs text-muted-foreground">Đã dùng {shortcut.useCount} lần</p></div><button type="button" aria-label={`Yêu thích ${shortcut.food.name}`} aria-pressed={shortcut.favorite} onClick={() => favoriteMutation.mutate({ id: shortcut.food.id, favorite: !shortcut.favorite })}><Heart className={`size-4 ${shortcut.favorite ? "fill-rose-500 text-rose-500" : "text-muted-foreground"}`} /></button></div>)}</div></div></CardContent></Card>}

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-center gap-2">
            <Button variant="outline" size="icon" aria-label="Ngày trước" onClick={() => setDate(shiftDate(date, -1))}><ChevronLeft /></Button>
            <Input className="w-40" type="date" aria-label="Ngày nhật ký" value={date} onChange={(event) => setDate(event.target.value)} />
            <Button variant="outline" size="icon" aria-label="Ngày sau" onClick={() => setDate(shiftDate(date, 1))}><ChevronRight /></Button>
          </div>
          <div className="text-center sm:text-right">
            <Badge className={status.className}>{status.label}</Badge>
            <p className="mt-1 text-xs text-muted-foreground">{status.hint}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <DiaryMacro title="Năng lượng" consumed={diary.consumed.calories} target={diary.targets.calories} remaining={diary.remaining.calories} unit="kcal" />
        <DiaryMacro title="Chất đạm" consumed={diary.consumed.protein} target={diary.targets.protein} remaining={diary.remaining.protein} unit="g" />
        <DiaryMacro title="Tinh bột" consumed={diary.consumed.carbs} target={diary.targets.carbs} remaining={diary.remaining.carbs} unit="g" />
        <DiaryMacro title="Chất béo" consumed={diary.consumed.fat} target={diary.targets.fat} remaining={diary.remaining.fat} unit="g" neutralOverage />
      </div>

      <Card className="border-sky-200 bg-sky-50/40">
        <CardContent className="grid gap-4 p-5 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <div className="flex items-center gap-2 font-semibold text-sky-950"><Droplets className="size-5" /> Nước hôm nay</div>
            <p className="mt-2 text-2xl font-black">{diary.waterMl} / {diary.waterTargetMl} ml</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-sky-100"><div className="h-full bg-sky-500" style={{ width: `${Math.min(100, diary.waterMl * 100 / Math.max(1, diary.waterTargetMl))}%` }} /></div>
          </div>
          <div className="flex flex-wrap gap-2">
            {[250, 350, 500].map((amount) => <Button key={amount} variant="outline" onClick={() => waterMutation.mutate(amount)}>+{amount}ml</Button>)}
            <Input className="w-28" type="number" min={1} max={10000} aria-label="Lượng nước (ml)" value={waterAmount} onChange={(event) => setWaterAmount(Number(event.target.value))} />
            <Button onClick={() => waterMutation.mutate(waterAmount)}>Ghi nước</Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        {mealTypes.map((mealType) => (
          <MealSection
            key={mealType}
            mealType={mealType}
            logs={diary.meals.filter((meal) => meal.mealType === mealType)}
            repeatLabel={copyableMeals(previousDiary.data?.meals ?? [], mealType).length ? `Giống ${previousLabel}` : null}
            repeating={repeatMutation.isPending}
            onRepeat={() => void repeatMeal(mealType)}
            onAdd={() => setEditor({ mealType })}
            onEdit={(log) => setEditor({ mealType, log })}
            onDelete={async (log) => {
              const ok = await confirm({
                title: "Xóa bữa ăn?",
                description: `${mealLabels[log.mealType] ?? "Bữa ăn"} ngày ${log.logDate} (${log.items.length} món) sẽ bị xóa khỏi nhật ký.`,
                confirmText: "Xóa",
                destructive: true,
              });
              if (ok) deleteMutation.mutate(log.id);
            }}
          />
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>Sao chép bữa từ ngày trước</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">Chọn một bữa ngày {previousDate}. Bạn có thể sửa món và khẩu phần trước khi lưu vào ngày {date}.</p>
          {previousDiary.isLoading ? <div className="space-y-2" role="status" aria-label="Đang tải bữa trước"><Skeleton className="h-10 w-full rounded-xl" /><Skeleton className="h-10 w-2/3 rounded-xl" /></div> : previousDiary.isError ? <ErrorState title="Không tải được bữa trước" message="Vui lòng thử lại." retryLabel="Thử tải lại bữa trước" onRetry={() => void previousDiary.refetch()} retrying={previousDiary.isFetching} /> : previousDiary.data?.meals.length ? (
            <div className="flex flex-wrap gap-2">{previousDiary.data.meals.map((meal, index) => <Button key={meal.id} variant="outline" onClick={() => {
              const draftItems: MealDraftItem[] = meal.items.map(item => ({ foodId: item.foodId, amount: item.servingAmount ?? item.quantity, unit: item.servingUnit ?? "SERVING" }));
              setEditor({ mealType: meal.mealType, draftItems });
            }}>{mealLabels[meal.mealType]} · {index + 1} · {meal.items.length} món</Button>)}</div>
          ) : <p className="text-sm text-muted-foreground">Ngày trước chưa ghi bữa ăn.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Xác nhận chất lượng dữ liệu ngày</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">Chỉ chọn “Đã ghi đầy đủ” khi đã ghi hết đồ ăn, thức uống trong ngày.</p>
          {(diary.status === "PARTIAL" || diary.status === "UNLOGGED") && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Ngày chưa xác nhận sẽ không được tính vào trung bình.</p>}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => statusMutation.mutate("COMPLETE")} disabled={diary.meals.length === 0 || statusMutation.isPending}>Đã ghi đầy đủ</Button>
            <Button variant="outline" onClick={() => statusMutation.mutate("PARTIAL")} disabled={statusMutation.isPending}>Ghi chưa đầy đủ</Button>
            {diary.meals.length === 0 && <Button variant="outline" onClick={() => statusMutation.mutate("FASTING")} disabled={statusMutation.isPending}>Ngày nhịn ăn</Button>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Xuất nhật ký ăn uống</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">File CSV mở được bằng Excel, mỗi món một dòng. Tối đa 366 ngày mỗi lần.</p>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <FormField label="Từ ngày"><Input type="date" value={exportFrom} max={exportTo || undefined} onChange={(event) => setExportFrom(event.target.value)} /></FormField>
            <FormField label="Đến ngày"><Input type="date" value={exportTo} min={exportFrom || undefined} onChange={(event) => setExportTo(event.target.value)} /></FormField>
            <Button variant="outline" disabled={exporting || Boolean(exportError)} onClick={() => void exportDiary()}><Download className="size-4" /> {exporting ? "Đang xuất..." : "Xuất CSV"}</Button>
          </div>
          {exportError && <p className="text-xs text-amber-700">{exportError}</p>}
        </CardContent>
      </Card>

      {editor && (
        <MealEditor
          key={`${editor.log?.id ?? editor.mealType}:${date}`}
          open
          mealType={editor.mealType}
          date={date}
          log={editor.log}
          draftItems={editor.draftItems}
          onClose={() => setEditor(null)}
          onSaved={async () => { setEditor(null); await refresh(); }}
        />
      )}
    </div>
  );
}

function DiaryMacro({ title, consumed, target, remaining, unit, neutralOverage = false }: { title: string; consumed: number; target: number; remaining: number; unit: string; neutralOverage?: boolean }) {
  const percent = Math.min(100, consumed * 100 / Math.max(1, target));
  return (
    <Card><CardContent className="p-5">
      <p className="text-sm font-semibold text-muted-foreground">{title}</p>
      <p className="mt-2 text-2xl font-black">{round(consumed)} <span className="text-sm font-medium">/ {round(target)} {unit}</span></p>
      <div className="my-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-emerald-500" style={{ width: `${percent}%` }} /></div>
      <p className={`text-xs ${remaining < 0 && !neutralOverage ? "text-red-600" : "text-muted-foreground"}`}>
        {remaining >= 0 ? `Còn ${round(remaining)} ${unit}` : `+${round(Math.abs(remaining))} ${unit} so với mục tiêu`}
      </p>
    </CardContent></Card>
  );
}

function MealSection({ mealType, logs, repeatLabel, repeating, onRepeat, onAdd, onEdit, onDelete }: { mealType: string; logs: MealLog[]; repeatLabel: string | null; repeating: boolean; onRepeat: () => void; onAdd: () => void; onEdit: (log: MealLog) => void; onDelete: (log: MealLog) => void }) {
  const totals = logs.reduce((sum, log) => ({ calories: sum.calories + log.totalCalories, protein: sum.protein + log.totalProtein, carbs: sum.carbs + log.totalCarbs, fat: sum.fat + log.totalFat }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between"><div><CardTitle>{mealLabels[mealType]}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{round(totals.calories)} kcal · P {round(totals.protein)}g · C {round(totals.carbs)}g · F {round(totals.fat)}g</p></div><div className="flex flex-wrap justify-end gap-2">{repeatLabel && <Button size="sm" variant="ghost" disabled={repeating} title={`Ghi lại các món của ${mealLabels[mealType].toLowerCase()} trước đó`} onClick={onRepeat}><Copy className="size-4" /> {repeatLabel}</Button>}<Button size="sm" variant="outline" onClick={onAdd}><Plus className="size-4" /> Ghi món</Button></div></CardHeader>
      <CardContent className="space-y-3">
        {logs.length === 0 ? <EmptyState kind="food" title={`Chưa có ${mealLabels[mealType].toLowerCase()}`} description="Ghi một hoặc nhiều món trong cùng một lần." /> : logs.map((log) => (
          <div key={log.id} className="rounded-2xl border bg-slate-50/60 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              {log.sourceType === "LUNCH_ORDER" ? <Badge className="bg-emerald-100 text-emerald-800"><Utensils className="size-3" /> Từ đơn cơm</Badge> : <Badge variant="outline">Nhập thủ công</Badge>}
              {log.readOnly ? <span className="flex items-center gap-1 text-xs text-muted-foreground"><LockKeyhole className="size-3" /> Đơn hàng giữ nguyên</span> : <div className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => onEdit(log)}>Sửa</Button><Button size="icon" variant="ghost" aria-label={`Xóa ${mealLabels[mealType].toLowerCase()}`} onClick={() => onDelete(log)}><Trash2 className="size-4 text-red-600" /></Button></div>}
            </div>
            <div className="space-y-2">{log.items.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 text-sm"><span>{item.foodName}</span><span className="text-muted-foreground">{item.servingAmount ?? item.quantity} {unitLabel(item.servingUnit)}</span></div>)}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function MealEditor({ open, mealType, date, log, draftItems, onClose, onSaved }: { open: boolean; mealType: string; date: string; log?: MealLog; draftItems?: MealDraftItem[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const queryClient = useQueryClient();
  const userId = useAuthStore(state => state.user?.userId);
  const [draftOwner] = useState(userId);
  const draftKey = userId && draftOwner === userId && !log ? `fittrack:meal-draft:${userId}:${date}:${mealType}` : null;
  const [recovery, setRecovery] = useState(() => readConvenience(draftKey, isMealDraft));
  const saved = useRef(false);
  const [search, setSearch] = useState("");
  const [collectionName, setCollectionName] = useState("");
  const [barcode, setBarcode] = useState("");
  const [photoAnalysis, setPhotoAnalysis] = useState<{ items: { name: string; estimatedGrams: number | null; calories: number | null }[]; note: string } | null>(null);
  const [photoMatches, setPhotoMatches] = useState<PhotoMatch[]>([]);
  const photoReading = useRef(false);
  const [items, setItems] = useState<MealDraftItem[]>(() => log
    ? log.items.map((item) => ({
      foodId: item.foodId,
      amount: item.servingAmount ?? item.quantity,
      unit: item.servingUnit ?? "SERVING",
    }))
    : draftItems ?? []);
  useEffect(() => {
    if (!recovery && !saved.current) writeConvenience(draftKey, items.length ? items : null);
  }, [draftKey, items, recovery]);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [searchPage, setSearchPage] = useState(0);
  useEffect(() => { const timer = window.setTimeout(() => { setDebouncedSearch(search); setSearchPage(0); }, 300); return () => window.clearTimeout(timer); }, [search]);
  const foodSearch = useQuery({ queryKey: ['foods', 'search', debouncedSearch, searchPage], queryFn: () => searchNutritionFoods(debouncedSearch, searchPage), enabled: open, staleTime: CATALOG_STALE_MS });
  const hydrateIds = [...new Set([...items, ...(recovery ?? [])].map(item => item.foodId))];
  const hydrated = useQueries({ queries: hydrateIds.map(id => ({ queryKey: ['foods', 'detail', id], queryFn: () => getNutritionFood(id), retry: false, enabled: open, staleTime: 60_000 })) });
  const photoSuggestions = useQueries({ queries: photoMatches.map(item => ({ queryKey: ['foods', 'photo-match', item.name], queryFn: () => searchNutritionFoods(item.name), enabled: open, staleTime: 60_000 })) });
  const foods = [...new Map([...loggedFoods(log), ...(foodSearch.data?.content ?? []), ...hydrated.flatMap(result => result.data ? [result.data] : []), ...photoSuggestions.flatMap(result => result.data?.content ?? [])].map(food => [food.id, food])).values()];
  const filteredFoods = foodSearch.data?.content ?? [];
  const unavailable = items.some(item => !foods.some(food => food.id === item.foodId));
  const selectedFoodIds = useMemo(() => new Set(items.map((item) => item.foodId)), [items]);
  const mutation = useMutation({
    mutationFn: async () => {
      if (recovery || unavailable || hydrated.some(result => result.isFetching) || !isMealDraft(items) || items.length === 0) throw new Error("Hãy kiểm tra bản nháp, thực phẩm và số lượng món trước khi lưu.");
      const payload = { mealType, logDate: date, items: items.map((item) => ({ foodId: item.foodId, quantity: factor(item, foods), servingAmount: item.amount, servingUnit: item.unit })) };
      return log ? updateMealLog(log.id, payload) : createMealLog(payload);
    },
    onSuccess: async () => { saved.current = true; writeConvenience(draftKey, null); toast.success(log ? "Đã cập nhật bữa ăn" : "Đã lưu bữa ăn"); await onSaved(); },
    onError: showMutationError("Không thể lưu bữa ăn"),
  });
  const collectionMutation = useMutation({ mutationFn: () => saveNutritionCollection({ name: collectionName.trim(), type: "SAVED_MEAL", servings: 1, items: items.map(item => ({ foodId: item.foodId, servingAmount: item.amount, servingUnit: item.unit })) }), onSuccess: async () => { toast.success("Đã lưu bữa để dùng nhanh"); setCollectionName(""); await queryClient.invalidateQueries({ queryKey: ["nutrition-convenience"] }); }, onError: showMutationError("Không thể lưu bộ bữa") });
  const barcodeMutation = useMutation({ mutationFn: () => getFoodByBarcode(barcode), onSuccess: food => { queryClient.setQueryData(['foods', 'detail', food.id], food); setItems(current => current.some(item => item.foodId === food.id) ? current : [...current, { foodId: food.id, amount: 1, unit: "SERVING" }]); toast.success(`Đã tìm thấy ${food.name}`); }, onError: showMutationError("Chưa tìm thấy thực phẩm theo mã vạch") });
  const photoMutation = useMutation({ mutationFn: analyzeFoodPhoto, onSuccess: data => {
    setPhotoAnalysis(data);
    setPhotoMatches(data.items.map(item => ({ ...item, foodId: foods.filter(food => normalizeFoodName(food.name) === normalizeFoodName(item.name)).length === 1 ? foods.find(food => normalizeFoodName(food.name) === normalizeFoodName(item.name))!.id : "" })));
  }, onError: showMutationError("Không thể phân tích ảnh món ăn") });
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const handlePhoto = async (file?: File) => {
    if (!file || photoReading.current || photoMutation.isPending) return;
    if (!["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"].includes(file.type)) { toast.error("Chỉ hỗ trợ ảnh PNG, JPEG, WebP, GIF hoặc AVIF."); return; }
    if (file.size === 0 || file.size > 1_500_000) { toast.error("Ảnh phải có dung lượng tối đa 1,5 MB."); return; }
    photoReading.current = true;
    setPhotoPreview(null);
    setPhotoAnalysis(null);
    setPhotoMatches([]);
    try {
      const dataUri = await fileToDataUri(file);
      setPhotoPreview(dataUri);
    } catch { toast.error("Không thể đọc ảnh. Vui lòng chọn ảnh khác."); }
    finally { photoReading.current = false; }
  };
  const applyPhotoMatches = () => {
    const matched = photoMatches.filter(item => item.foodId);
    if (!matched.length) { toast.error("Hãy chọn ít nhất một món trong kho thực phẩm."); return; }
    setItems(current => {
      const next = [...current];
      for (const item of matched) {
        const food = foods.find(candidate => candidate.id === item.foodId);
        if (!food || next.some(selected => selected.foodId === food.id)) continue;
        const useGrams = Boolean(item.estimatedGrams && item.estimatedGrams > 0 && food.servingSizeGrams && !/ml|lít|liter|litre/i.test(food.unit));
        next.push({ foodId: food.id, amount: useGrams ? item.estimatedGrams! : 1, unit: useGrams ? "GRAM" : "SERVING" });
      }
      return next;
    });
    toast.success("Đã thêm vào bản nháp. Kiểm tra khẩu phần trước khi lưu.");
  };
  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent className="flex max-h-[min(90dvh,760px)] w-[calc(100vw-1rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:w-full sm:max-w-3xl sm:p-0">
        <DialogHeader className="shrink-0 px-5 pt-5 pr-14 pb-4 sm:px-6 sm:pt-6 sm:pr-14">
          <DialogTitle>{log ? "Chỉnh sửa" : "Ghi món vào"} {mealLabels[mealType]?.toLowerCase()}</DialogTitle>
          <DialogDescription>Tìm món, chọn nhiều món rồi điều chỉnh số lượng ở bên dưới.</DialogDescription>
        </DialogHeader>

        <div className="shrink-0 border-y bg-muted/25 px-5 py-4 sm:px-6">
          {recovery && <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm"><p>Bữa này còn bản nháp chưa lưu. Khôi phục hay bỏ?</p><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" onClick={() => {
            const available = recovery.filter(item => foods.some(food => food.id === item.foodId && (item.unit === "SERVING" || (food.servingSizeGrams ?? 0) > 0)));
            if (available.length !== recovery.length) toast.info("Một số món không còn dùng được với khẩu phần đã lưu. Hãy chọn lại món và số lượng.");
            setItems(available); setRecovery(null);
          }} disabled={hydrated.some(result => result.isFetching)}>Khôi phục bản nháp</Button><Button size="sm" variant="outline" onClick={() => { writeConvenience(draftKey, null); setRecovery(null); }}>Bỏ bản nháp cũ</Button></div></div>}
          <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]"><Input placeholder="Nhập hoặc quét mã vạch" aria-label="Mã vạch" value={barcode} onChange={event => setBarcode(event.target.value)} /><Button variant="outline" disabled={!barcode.trim() || barcodeMutation.isPending} onClick={() => barcodeMutation.mutate()}><ScanLine className="size-4" /> Tra mã</Button><label className={`inline-flex h-10 items-center justify-center gap-2 rounded-md border bg-background px-4 text-sm font-medium ${photoMutation.isPending ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-muted"}`}><Camera className="size-4" /> Phân tích ảnh<input className="hidden" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" capture="environment" disabled={photoMutation.isPending} onChange={event => { void handlePhoto(event.target.files?.[0]); event.target.value = ""; }} /></label></div>
          <label className="mb-3 inline-flex cursor-pointer rounded-md border px-3 py-2 text-sm focus-within:ring-2">
            Chọn ảnh bữa ăn
            <input aria-label="Chọn ảnh bữa ăn" className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" disabled={photoMutation.isPending} onChange={event => { void handlePhoto(event.target.files?.[0]); event.target.value = ""; }} />
          </label>
          {photoPreview && <div className="mb-3 flex flex-wrap items-center gap-2">
            <img src={photoPreview} alt="Ảnh bữa ăn đã chọn" className="h-24 w-24 rounded-md object-cover" />
            <Button variant="outline" disabled={photoMutation.isPending} onClick={() => { setPhotoAnalysis(null); setPhotoMatches([]); photoMutation.mutate(photoPreview); }}>Phân tích ảnh</Button>
            <Button variant="outline" disabled={photoMutation.isPending} onClick={() => { setPhotoPreview(null); setPhotoAnalysis(null); setPhotoMatches([]); }}>Bỏ ảnh</Button>
          </div>}
          {photoMutation.isPending && <p className="mb-3 text-xs text-emerald-700">Đang phân tích ảnh…</p>}
          {photoAnalysis && <div className="mb-3 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs"><p className="font-semibold">Ước tính từ ảnh — chọn món tương ứng trước khi thêm vào bản nháp</p>{photoMatches.map((item, index) => <div key={`${item.name}-${index}`} className="grid gap-1 sm:grid-cols-2"><span>{item.name}: khoảng {item.estimatedGrams ?? "?"}g, {item.calories ?? "?"} kcal</span><select aria-label={`Món trong kho cho ${item.name}`} className="h-9 min-w-0 rounded-md border bg-background px-2" value={item.foodId} onChange={event => setPhotoMatches(current => current.map((value, position) => position === index ? { ...value, foodId: event.target.value } : value))}><option value="">Chọn món trong kho (hoặc bỏ qua)</option>{foods.map(food => <option key={food.id} value={food.id}>{food.name}</option>)}</select></div>)}<p className="text-muted-foreground">{photoAnalysis.note}</p><Button type="button" size="sm" disabled={!photoMatches.some(item => item.foodId)} onClick={applyPhotoMatches}>Thêm món đã chọn vào bản nháp</Button><p className="text-muted-foreground">Món chưa nhận ra được, hãy tìm hoặc tạo trong kho thực phẩm.</p></div>}
          {photoAnalysis && <p className="mb-3 text-xs text-amber-800">Ảnh chỉ ước tính, hãy chỉnh lại số lượng trước khi lưu.</p>}
          <Input
            autoFocus
            placeholder="Tìm món ăn..."
            aria-label="Tìm món ăn"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="mt-3 grid max-h-[min(36dvh,16rem)] grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-2 overflow-y-auto overflow-x-hidden pr-1">
            {filteredFoods.length === 0 ? !foodSearch.isSuccess ? null : (
              <p className="col-span-full rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                Không tìm thấy món phù hợp.
              </p>
            ) : filteredFoods.map((food) => {
              const selected = selectedFoodIds.has(food.id);
              return (
                <Button
                  key={food.id}
                  type="button"
                  variant={selected ? "secondary" : "outline"}
                  className="h-auto min-h-10 min-w-0 justify-start overflow-hidden rounded-xl px-3 py-2 text-left"
                  disabled={selected}
                  title={`${food.name} · ${food.unit}`}
                  onClick={() => setItems((current) => [...current, { foodId: food.id, amount: 1, unit: "SERVING" }])}
                >
                  {selected ? <Check className="size-4 shrink-0" /> : <Plus className="size-4 shrink-0" />}
                  {food.imageUrl && <img src={resolveApiAssetUrl(food.imageUrl)} alt="" loading="lazy" className="size-9 shrink-0 rounded-lg object-cover" />}
                  <span className="min-w-0 truncate">{food.name} · {food.unit}</span>
                </Button>
              );
            })}
          </div>
          {foodSearch.isFetching && <p className="mt-2 text-xs text-muted-foreground">Đang tìm thực phẩm…</p>}
          {foodSearch.isError && <ErrorState className="mt-2" title="Không thể tải thực phẩm." message="Vui lòng thử lại." onRetry={() => void foodSearch.refetch()} retrying={foodSearch.isFetching} />}
          <div className="mt-2 flex items-center justify-between gap-2"><Button size="sm" variant="outline" disabled={searchPage === 0 || foodSearch.isFetching} onClick={() => setSearchPage(value => value - 1)}>Trước</Button><span className="text-xs">Trang {searchPage + 1} · {foodSearch.data?.totalElements ?? 0} món</span><Button size="sm" variant="outline" disabled={foodSearch.isFetching || searchPage + 1 >= (foodSearch.data?.totalPages ?? 1)} onClick={() => setSearchPage(value => value + 1)}>Tiếp</Button></div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed bg-slate-50/60 p-5 text-center">
              <p className="font-medium">Chưa chọn món nào</p>
              <p className="mt-1 text-xs text-muted-foreground">Chọn một hoặc nhiều món ở danh sách phía trên.</p>
            </div>
          ) : (
            <div className="space-y-3">{items.map((item, index) => {
              const food = foods.find((candidate) => candidate.id === item.foodId);
              return (
                <div key={`${item.foodId}-${index}`} className="min-w-0 rounded-2xl border p-4">
                  <div className="min-w-0">
                    <p className="truncate font-semibold" title={food?.name}>{food?.name ?? log?.items.find(old => old.foodId === item.foodId)?.foodName ?? 'Thực phẩm chưa tải hoặc không còn khả dụng'}</p>
                    {!food && <p className="text-xs text-amber-700">Chờ tải thực phẩm; nếu đã lưu trữ, hãy bỏ và chọn món khác trước khi lưu.</p>}
                    <p className="text-xs text-muted-foreground">{food?.verified ? "✓ Dữ liệu đã xác minh" : "~ Dữ liệu tham khảo"}</p>
                  </div>
                  <div className="mt-3 grid min-w-0 grid-cols-2 items-end gap-2 sm:grid-cols-[minmax(72px,0.8fr)_minmax(110px,1.2fr)_auto] sm:gap-3">
                    <FormField label="Số lượng">
                      <Input type="number" inputMode="decimal" min={0.01} step={0.1} value={item.amount} onChange={(event) => setItems((current) => current.map((value, position) => position === index ? { ...value, amount: Number(event.target.value) } : value))} />
                    </FormField>
                    <FormField label="Đơn vị">
                      <select className="h-10 min-w-0 w-full rounded-md border bg-background px-3 text-sm" value={item.unit} onChange={(event) => setItems((current) => current.map((value, position) => position === index ? { ...value, unit: event.target.value as ServingUnit } : value))}>
                        <option value="SERVING">Khẩu phần</option>
                        {food?.servingSizeGrams ? (/ml|lít|liter|litre/i.test(food.unit) ? <option value="ML">ml</option> : <option value="GRAM">Gram</option>) : null}
                      </select>
                    </FormField>
                    <Button className="col-span-2 justify-self-end sm:col-span-1" type="button" size="icon" variant="ghost" aria-label={`Xóa ${food?.name ?? "món"}`} onClick={() => setItems((current) => current.filter((_, position) => position !== index))}>
                      <Trash2 className="size-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              );
            })}</div>
          )}
        </div>

        <div className="shrink-0 border-t bg-background px-5 py-4 sm:px-6">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row"><Input placeholder="Tên bữa muốn lưu, ví dụ: Bữa sáng thường ngày" aria-label="Tên bữa muốn lưu" value={collectionName} onChange={event => setCollectionName(event.target.value)} /><Button variant="outline" disabled={Boolean(recovery) || !isMealDraft(items) || !collectionName.trim() || items.length === 0 || collectionMutation.isPending} onClick={() => collectionMutation.mutate()}><BookmarkPlus className="size-4" /> Lưu dùng nhanh</Button></div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button className="w-full sm:w-auto" variant="outline" onClick={onClose}>Hủy</Button>
          <Button className="w-full sm:w-auto" disabled={mutation.isPending || Boolean(recovery) || unavailable || hydrated.some(result => result.isFetching) || items.length === 0 || !isMealDraft(items)} onClick={() => mutation.mutate()}>
            {mutation.isPending ? "Đang lưu..." : `Lưu ${items.length} món`}
          </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Foods of the meal being edited, as they were logged. Keeps a meal editable after a food was archived. */
function loggedFoods(log?: MealLog): Food[] {
  return (log?.items ?? []).map((item) => {
    const servings = item.quantity || 1;
    return {
      id: item.foodId, name: item.foodName, unit: item.foodUnit ?? "phần", custom: false, active: false,
      calories: item.calories / servings, protein: item.protein / servings, carbs: item.carbs / servings, fat: item.fat / servings,
      servingSizeGrams: item.servingSizeGramsSnapshot, verified: item.foodVerified ?? undefined,
    };
  });
}

function factor(item: MealDraftItem, foods: Food[]) {
  if (item.unit === "SERVING") return item.amount;
  const size = foods.find((food) => food.id === item.foodId)?.servingSizeGrams;
  return size ? item.amount / size : item.amount;
}
function shiftDate(value: string, days: number) { const date = new Date(`${value}T12:00:00`); date.setDate(date.getDate() + days); return toLocalDateInput(date); }
function unitLabel(unit?: ServingUnit | null) { return unit === "GRAM" ? "g" : unit === "ML" ? "ml" : "khẩu phần"; }
function round(value: number) { return Math.round(value * 10) / 10; }
function showMutationError(fallback: string) { return (error: unknown) => { const message = axios.isAxiosError(error) ? error.response?.data?.message : error instanceof Error && error.message !== "EMPTY" ? error.message : undefined; toast.error(message || fallback); }; }
function fileToDataUri(file: File): Promise<string> { return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); }); }
