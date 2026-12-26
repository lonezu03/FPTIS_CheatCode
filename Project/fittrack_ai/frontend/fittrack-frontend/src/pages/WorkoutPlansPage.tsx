import { useEffect, useState } from "react";
import { useConfirm } from "@/components/common/ConfirmDialog";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/auth.store";
import { resolveApiAssetUrl } from "@/api/axios";
import { CATALOG_STALE_MS } from "@/lib/query-times";
import { clearSessionDraft, readSessionDraft, writeSessionDraft } from "@/lib/sessionDraft";
import axios from "axios";
import { Plus } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { getExercises, type Exercise } from "../api/workout.api";
import {
  createWorkoutPlan,
  deleteWorkoutPlan,
  getWorkoutPlansPage,
  getWorkoutPlanDetail,
  updateWorkoutPlan,
  type WorkoutPlan,
  type WorkoutPlanTemplate,
  type WorkoutPlanPayload,
} from "../api/workout-plan.api";

import PageHeader from "../components/PageHeader";
import TableLoading from "../components/common/TableLoading";
import EmptyState from "../components/common/EmptyState";
import ErrorState from "../components/common/ErrorState";
import DataPagination from "../components/common/DataPagination";
import { useServerPagination } from "../hooks/useServerPagination";
import FormField from "../components/common/FormField";
import ExercisePicker from "../components/workouts/ExercisePicker";
import TrainingPrograms from "@/components/workouts/TrainingPrograms";
import WorkoutPlanTemplates from "@/components/workouts/WorkoutPlanTemplates";
import WorkoutGroupFields from "@/components/workouts/WorkoutGroupFields";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";

type PlanExerciseDraft = {
  exerciseId: string;
  exerciseOrder: number;
  targetSets: number;
  targetReps: number;
  targetWeight: number;
  targetRir: number;
  restSeconds?: number;
  minReps?: number;
  maxReps?: number;
  coachingNote?: string;
  groupKey?: string|null; groupType?: string|null; groupRounds?: number|null; betweenExerciseRestSeconds?:number|null; betweenRoundRestSeconds?:number|null;
};

type PlanDayDraft = {
  name: string;
  dayOrder: number;
  exercises: PlanExerciseDraft[];
};

const firstDay = (exerciseId: string): PlanDayDraft => ({
  name: "Ngày 1",
  dayOrder: 1,
  exercises: [{ exerciseId, exerciseOrder: 1, targetSets: 3, targetReps: 10, targetWeight: 0, targetRir: 2 }],
});

const showEditor = (focusName = false) => window.setTimeout(() => {
  document.getElementById("workout-plan-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  if (focusName) document.getElementById("plan-name")?.focus({ preventScroll: true });
}, 0);

export default function WorkoutPlansPage() {
  const owner = useAuthStore(state => state.user?.userId ?? "");
  return <WorkoutPlanWorkspace key={owner} owner={owner} />;
}

function WorkoutPlanWorkspace({ owner }: { owner: string }) {
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const navigate = useNavigate();

  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [draftDays, setDraftDays] = useState<PlanDayDraft[]>(() => [firstDay("")]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);

  const exercisesQuery = useQuery({
    queryKey: ["exercises"],
    queryFn: getExercises,
    staleTime: CATALOG_STALE_MS,
  });
  const planPager = useServerPagination(12);

  const plansQuery = useQuery({
    queryKey: ["workout-plans", planPager.page, planPager.pageSize],
    queryFn: () => getWorkoutPlansPage(planPager.page - 1, planPager.pageSize),
    placeholderData: (previous) => previous,
  });

  const exercises = exercisesQuery.data ?? [];
  const plans = plansQuery.data?.content ?? [];
  const planPagination = {
    ...planPager,
    paginatedItems: plans,
    totalItems: plansQuery.data?.totalElements ?? 0,
    totalPages: Math.max(1, plansQuery.data?.totalPages ?? 1),
  };
  const defaultExerciseId = exercises[0]?.id ?? "";

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string | null; payload: WorkoutPlanPayload }) =>
      id ? updateWorkoutPlan(id, payload) : createWorkoutPlan(payload),
    onSuccess: () => {
      toast.success(editingPlanId ? "Đã cập nhật giáo án" : "Đã tạo giáo án");
      queryClient.invalidateQueries({ queryKey: ["workout-plans"] });
      resetEditor();
    },
    onError: (error) => {
      const message = axios.isAxiosError(error) ? error.response?.data?.message : undefined;
      toast.error(message || "Không thể lưu giáo án");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteWorkoutPlan,
    onSuccess: () => {
      toast.success("Đã xóa giáo án");
      queryClient.invalidateQueries({ queryKey: ["workout-plans"] });
    },
    onError: (error) => {
      const message = axios.isAxiosError(error) ? error.response?.data?.message : undefined;
      toast.error(message || "Không thể xóa giáo án");
    },
  });

  const [bulkDay, setBulkDay] = useState<number | null>(null);
  const [bulkSelected, setBulkSelected] = useState<string[]>([]);
  const [bulkSearch, setBulkSearch] = useState("");
  type EditorDraft = { editingPlanId: string | null; fingerprint: string | null; name: string; description: string; draftDays: PlanDayDraft[] };
  const [recoverable, setRecoverable] = useState(() => readSessionDraft<EditorDraft>(owner, "workout-plan"));
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (dirty && !recoverable) writeSessionDraft(owner, "workout-plan", { editingPlanId, fingerprint, name, description, draftDays });
  }, [owner, dirty, recoverable, editingPlanId, fingerprint, name, description, draftDays]);
  const reorder = (dayIndex: number, exerciseIndex: number | null, delta: number) => {
    setDirty(true);
    setDraftDays(current => {
      const next = structuredClone(current);
      const list = exerciseIndex == null ? next : next[dayIndex].exercises;
      const index = exerciseIndex ?? dayIndex;
      if (index + delta < 0 || index + delta >= list.length) return current;
      [list[index], list[index + delta]] = [list[index + delta], list[index]];
      return next.map((day, i) => ({ ...day, dayOrder: i + 1, exercises: day.exercises.map((exercise, j) => ({ ...exercise, exerciseOrder: j + 1 })) }));
    });
  };

  const addDay = () => {
    setDirty(true);
    setDraftDays((prev) => [
      ...prev,
      {
          name: `Ngày ${prev.length + 1}`,
        dayOrder: prev.length + 1,
        exercises: [
          {
            exerciseId: exercises[0]?.id ?? "",
            exerciseOrder: 1,
            targetSets: 3,
            targetReps: 10,
            targetWeight: 0,
            targetRir: 2,
          },
        ],
      },
    ]);
  };

  const updateDay = (index: number, field: "name" | "dayOrder", value: string | number) => {
    setDirty(true);
    setDraftDays((prev) =>
      prev.map((day, dayIndex) =>
        dayIndex === index
          ? {
              ...day,
              [field]: value,
            }
          : day
      )
    );
  };

  const removeDay = (index: number) => {
    setDirty(true);
    setDraftDays((prev) => prev.filter((_, dayIndex) => dayIndex !== index));
  };

  const addExerciseToDay = (dayIndex: number) => {
    setDirty(true);
    setDraftDays((prev) =>
      prev.map((day, index) => {
        if (index !== dayIndex) {
          return day;
        }

        return {
          ...day,
          exercises: [
            ...day.exercises,
            {
              exerciseId: exercises[0]?.id ?? "",
              exerciseOrder: day.exercises.length + 1,
              targetSets: 3,
              targetReps: 10,
              targetWeight: 0,
              targetRir: 2,
            },
          ],
        };
      })
    );
  };

  const removeExerciseFromDay = (dayIndex: number, exerciseIndex: number) => {
    setDirty(true);
    setDraftDays((prev) =>
      prev.map((day, index) => {
        if (index !== dayIndex) {
          return day;
        }

        return {
          ...day,
          exercises: day.exercises.filter((_, currentExerciseIndex) => currentExerciseIndex !== exerciseIndex),
        };
      })
    );
  };

  const updateDayExercise = (
    dayIndex: number,
    exerciseIndex: number,
    field: keyof PlanExerciseDraft,
    value: string | number
  ) => {
    setDirty(true);
    setDraftDays((prev) =>
      prev.map((day, index) => {
        if (index !== dayIndex) {
          return day;
        }

        return {
          ...day,
          exercises: day.exercises.map((exercise, currentExerciseIndex) =>
            currentExerciseIndex === exerciseIndex
              ? {
                  ...exercise,
                  [field]: value,
                }
              : exercise
          ),
        };
      })
    );
  };

  /** The rep range follows the target until the user sets a different range. */
  const updateTargetReps = (dayIndex: number, exerciseIndex: number, reps: number) => {
    const { targetReps, minReps, maxReps } = draftDays[dayIndex].exercises[exerciseIndex];
    updateDayExercise(dayIndex, exerciseIndex, "targetReps", reps);
    if (minReps === targetReps) updateDayExercise(dayIndex, exerciseIndex, "minReps", reps);
    if (maxReps === targetReps) updateDayExercise(dayIndex, exerciseIndex, "maxReps", reps);
  };

  const planPayload = (): WorkoutPlanPayload => ({
      version: fingerprint ? (JSON.parse(fingerprint) as WorkoutPlan).version : undefined,
      name,
      description,
      days: draftDays.map((day) => ({
        name: day.name,
        dayOrder: day.dayOrder,
        exercises: day.exercises.map((exercise, index) => ({
          exerciseId: exercise.exerciseId || defaultExerciseId,
          exerciseOrder: index + 1,
          targetSets: exercise.targetSets,
          targetReps: exercise.targetReps,
          targetWeight: exercise.targetWeight,
          targetRir: exercise.targetRir,
          restSeconds: exercise.restSeconds ?? 90,
          minReps: exercise.minReps ?? exercise.targetReps,
          maxReps: exercise.maxReps ?? exercise.targetReps,
          coachingNote: exercise.coachingNote ?? "",
          groupKey:exercise.groupKey,groupType:exercise.groupType,groupRounds:exercise.groupRounds,betweenExerciseRestSeconds:exercise.betweenExerciseRestSeconds,betweenRoundRestSeconds:exercise.betweenRoundRestSeconds,
        })),
      })),
  });

  const closeEditor = async () => {
    if (dirty && !(await confirm({ title: "Bỏ thay đổi đang nhập?", description: "Phần đang nhập chưa lưu sẽ mất.", confirmText: "Bỏ thay đổi", cancelText: "Ở lại", destructive: true }))) return;
    resetEditor();
  };

  const handleSave = () => {
    if (!name.trim()) { toast.error("Vui lòng nhập tên giáo án"); document.getElementById("plan-name")?.focus(); return; }
    if (draftDays.some(day => !day.name.trim())) { toast.error("Vui lòng nhập tên cho từng ngày tập"); return; }
    saveMutation.mutate({ id: editingPlanId, payload: planPayload() });
  };

  const resetEditor = () => {
    clearSessionDraft(owner, "workout-plan"); setDirty(false); setRecoverable(null); setFingerprint(null);
    setEditingPlanId(null);
    setName("");
    setDescription("");
    setDraftDays([firstDay(defaultExerciseId)]);
    setEditorOpen(false);
  };

  const startEditing = async (plan: WorkoutPlan) => {
    if (dirty && !(await confirm({ title: "Bỏ thay đổi đang nhập?", description: `Phần đang nhập chưa lưu sẽ mất để mở giáo án "${plan.name}".`, confirmText: "Bỏ thay đổi", cancelText: "Ở lại", destructive: true }))) return false;
    setFingerprint(JSON.stringify(plan)); setDirty(false);
    setEditingPlanId(plan.id);
    loadPlan(plan);
    return true;
  };

  const openTemplate = (template: WorkoutPlanTemplate) => {
    setEditingPlanId(null);
    setFingerprint(null);
    setDirty(true);
    loadPlan(template);
  };

  const loadPlan = (plan: WorkoutPlanTemplate) => {
    setShowTemplates(false);
    setName(plan.name);
    setDescription(plan.description ?? "");
    setDraftDays(plan.days.map(day => ({
      name: day.name,
      dayOrder: day.dayOrder,
      exercises: day.exercises.map(exercise => ({
        exerciseId: exercise.exerciseId,
        exerciseOrder: exercise.exerciseOrder,
        targetSets: exercise.targetSets,
        targetReps: exercise.targetReps,
        targetWeight: exercise.targetWeight ?? 0,
        targetRir: exercise.targetRir ?? 2,
        restSeconds: exercise.restSeconds ?? 90,
        minReps: exercise.minReps ?? exercise.targetReps,
        maxReps: exercise.maxReps ?? exercise.targetReps,
        coachingNote: exercise.coachingNote ?? "",
        groupKey:exercise.groupKey,groupType:exercise.groupType,groupRounds:exercise.groupRounds,betweenExerciseRestSeconds:exercise.betweenExerciseRestSeconds,betweenRoundRestSeconds:exercise.betweenRoundRestSeconds,
      })),
    })));
    setEditorOpen(true);
    showEditor();
  };

  if (exercisesQuery.isLoading || plansQuery.isLoading) {
    return <div className="space-y-4 md:space-y-6"><Skeleton className="h-8 w-32" /><Skeleton className="h-14 w-full rounded-2xl" /><Skeleton className="h-72 w-full rounded-2xl" /><TableLoading rows={2} rowClassName="h-40 rounded-2xl" label="Đang tải giáo án" /></div>;
  }

  if (exercisesQuery.isError || plansQuery.isError) {
    return <ErrorState title="Không thể tải giáo án" message="Vui lòng thử lại." onRetry={() => { if (exercisesQuery.isError) void exercisesQuery.refetch(); if (plansQuery.isError) void plansQuery.refetch(); }} retrying={exercisesQuery.isFetching || plansQuery.isFetching} />;
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader title="Giáo án" />
        {!editorOpen && <div className="flex flex-wrap gap-2">
          {!recoverable && <Button variant="outline" aria-expanded={showTemplates} onClick={() => setShowTemplates(open => !open)}>Giáo án mẫu</Button>}
          <Button onClick={() => { setShowTemplates(false); setEditorOpen(true); showEditor(true); }}><Plus className="size-4" />Tạo giáo án</Button>
        </div>}
      </div>
      {showTemplates && !editorOpen && !recoverable && <WorkoutPlanTemplates owner={owner} onSelect={openTemplate} />}
      <details className="rounded-2xl border bg-card p-4"><summary className="cursor-pointer font-semibold">Chu kỳ 4–12 tuần và lịch tập giáo án</summary><div className="mt-4"><TrainingPrograms plans={plans} /></div></details>

      {recoverable && <Card><CardContent className="space-y-3 p-4"><p>Có bản nháp giáo án chưa lưu trong tab này.</p><div className="flex flex-wrap gap-2"><Button onClick={async () => {
        try {
          if (typeof recoverable.name !== 'string' || typeof recoverable.description !== 'string' || !Array.isArray(recoverable.draftDays) || !recoverable.draftDays.length || recoverable.draftDays.length > 31
            || !recoverable.draftDays.every(day => typeof day?.name === 'string' && Array.isArray(day.exercises) && day.exercises.length > 0 && day.exercises.length <= 50 && day.exercises.every(item => typeof item?.exerciseId === 'string' && exercises.some(ex => ex.id === item.exerciseId) && [item.targetSets, item.targetReps, item.targetWeight, item.targetRir].every(Number.isFinite)))) throw new Error();
          if (recoverable.editingPlanId) {
            const current = await getWorkoutPlanDetail(recoverable.editingPlanId);
            if (JSON.stringify(current) !== recoverable.fingerprint) { toast.error("Giáo án đã thay đổi. Hãy bỏ nháp và mở lại bản mới để tránh ghi đè."); return; }
          }
          setEditingPlanId(recoverable.editingPlanId); setFingerprint(recoverable.fingerprint); setName(recoverable.name); setDescription(recoverable.description); setDraftDays(recoverable.draftDays); setEditorOpen(true); setRecoverable(null); setDirty(true);
        } catch { toast.error("Không thể khôi phục bản nháp. Hãy mở lại giáo án."); }
      }}>Khôi phục nháp</Button><Button variant="outline" onClick={() => { clearSessionDraft(owner, "workout-plan"); setRecoverable(null); }}>Bỏ nháp</Button></div></CardContent></Card>}
      {editorOpen && <Card id="workout-plan-editor" onChange={() => setDirty(true)}>
        <CardHeader>
            <CardTitle>{editingPlanId ? "Chỉnh sửa giáo án" : "Tạo giáo án"}</CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Tên giáo án" htmlFor="plan-name" hint="Tên ngắn gọn để bạn dễ tìm và sử dụng lại." required>
              <Input id="plan-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ví dụ: Push/Pull/Legs tại phòng gym" />
            </FormField>
            <FormField label="Mô tả mục tiêu" htmlFor="plan-description" hint="Ghi mục tiêu, số ngày và dụng cụ cần thiết.">
              <Input id="plan-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Ví dụ: 4 ngày/tuần với máy, Smith và tạ tự do" />
            </FormField>
          </div>

          <div className="space-y-4">
            {draftDays.map((day, dayIndex) => (
              <div key={dayIndex} className="space-y-4 rounded-2xl border bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">Ngày {dayIndex + 1}</h3>
                  <div className="flex flex-wrap gap-1"><Button variant="outline" size="sm" onClick={() => reorder(dayIndex, null, -1)} disabled={dayIndex === 0} aria-label={`Đưa ngày ${dayIndex + 1} lên`}>↑</Button><Button variant="outline" size="sm" onClick={() => reorder(dayIndex, null, 1)} disabled={dayIndex === draftDays.length - 1}>↓</Button><Button variant="outline" size="sm" onClick={() => { setDirty(true); setDraftDays(prev => [...prev, { ...structuredClone(day), name: `${day.name} (bản sao)`, dayOrder: prev.length + 1 }]); }}>Nhân bản ngày</Button></div>

                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => removeDay(dayIndex)}
                    disabled={draftDays.length === 1}
                  >
                    Xóa ngày
                  </Button>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <FormField label="Tên ngày tập" htmlFor={`plan-day-name-${dayIndex}`} hint="Ví dụ: Ngày đẩy, Chân & mông." className="md:col-span-2" required>
                    <Input
                      id={`plan-day-name-${dayIndex}`}
                      value={day.name}
                      onChange={(event) => updateDay(dayIndex, "name", event.target.value)}
                      placeholder="Tên ngày tập"
                    />
                  </FormField>
                  <FormField label="Thứ tự ngày" htmlFor={`plan-day-order-${dayIndex}`} hint="Vị trí ngày trong giáo án." required>
                    <Input
                      id={`plan-day-order-${dayIndex}`}
                      type="number"
                      min={1}
                      value={day.dayOrder}
                      onChange={(event) => updateDay(dayIndex, "dayOrder", Number(event.target.value))}
                    />
                  </FormField>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">Danh sách bài tập</p>
                      <p className="text-xs text-muted-foreground">Thiết lập khối lượng mục tiêu cho từng bài.</p>
                    </div>

                    <Button variant="outline" size="sm" onClick={() => addExerciseToDay(dayIndex)}>
                    Thêm bài tập
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => { setBulkDay(dayIndex); setBulkSelected([]); }}>Chọn nhiều bài</Button>
                  </div>

                  {day.exercises.map((exercise, exerciseIndex) => (
                    <div key={exerciseIndex} className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-12">
                      <FormField
                        label="Bài tập"
                        htmlFor={`plan-exercise-${dayIndex}-${exerciseIndex}`}
                        hint="Tìm theo tên rồi lọc thêm bằng nhóm cơ chính hoặc dụng cụ."
                        className="md:col-span-4"
                        required
                      >
                        <ExercisePicker
                          id={`plan-exercise-${dayIndex}-${exerciseIndex}`}
                          exercises={exercises}
                          value={exercise.exerciseId || defaultExerciseId}
                          onChange={(exerciseId) =>
                            updateDayExercise(dayIndex, exerciseIndex, "exerciseId", exerciseId)
                          }
                        />
                      </FormField>

                      <ExercisePreview
                        exercise={exercises.find(
                          (item) => item.id === (exercise.exerciseId || defaultExerciseId)
                        )}
                      />
                      <div className="flex gap-2 md:col-span-12"><Button variant="outline" size="sm" disabled={exerciseIndex === 0} onClick={() => reorder(dayIndex, exerciseIndex, -1)}>↑ Lên</Button><Button variant="outline" size="sm" disabled={exerciseIndex === day.exercises.length - 1} onClick={() => reorder(dayIndex, exerciseIndex, 1)}>↓ Xuống</Button></div>

                      <FormField label="Số hiệp" htmlFor={`plan-sets-${dayIndex}-${exerciseIndex}`} hint="Số lượt thực hiện." className="md:col-span-2" required>
                        <Input
                          id={`plan-sets-${dayIndex}-${exerciseIndex}`}
                          type="number"
                          min={1}
                          max={20}
                          value={exercise.targetSets}
                          onChange={(event) =>
                            updateDayExercise(dayIndex, exerciseIndex, "targetSets", Number(event.target.value))
                          }
                        />
                      </FormField>

                      <FormField label="Lần lặp/hiệp" htmlFor={`plan-reps-${dayIndex}-${exerciseIndex}`} unit="reps" className="md:col-span-2" required>
                        <Input
                          id={`plan-reps-${dayIndex}-${exerciseIndex}`}
                          type="number"
                          min={1}
                          max={100}
                          value={exercise.targetReps}
                          onChange={(event) =>
                            updateTargetReps(dayIndex, exerciseIndex, Number(event.target.value))
                          }
                        />
                      </FormField>

                      <FormField label="Mức tạ" htmlFor={`plan-weight-${dayIndex}-${exerciseIndex}`} unit="kg" className="md:col-span-2">
                        <Input
                          id={`plan-weight-${dayIndex}-${exerciseIndex}`}
                          type="number"
                          min={0}
                          step={0.5}
                          value={exercise.targetWeight}
                          onChange={(event) =>
                            updateDayExercise(dayIndex, exerciseIndex, "targetWeight", Number(event.target.value))
                          }
                        />
                      </FormField>

                      <FormField label="RIR" htmlFor={`plan-rir-${dayIndex}-${exerciseIndex}`} hint="Số lần còn có thể lặp." className="md:col-span-2">
                        <Input
                          id={`plan-rir-${dayIndex}-${exerciseIndex}`}
                          type="number"
                          min={0}
                          max={10}
                          value={exercise.targetRir}
                          onChange={(event) =>
                            updateDayExercise(dayIndex, exerciseIndex, "targetRir", Number(event.target.value))
                          }
                        />
                      </FormField>

                      <details className="rounded-xl border p-3 md:col-span-12"><summary className="cursor-pointer text-sm font-semibold">Nâng cao: khoảng lần lặp, nghỉ, nhóm bài, ghi chú</summary><div className="mt-3 grid gap-3 md:grid-cols-12">
                      {([['minReps', 'Số lần tối thiểu'], ['maxReps', 'Số lần tối đa'], ['restSeconds', 'Nghỉ giữa hiệp (giây)']] as const).map(([field, label]) => <FormField key={field} label={label} className="md:col-span-4"><Input type="number" min={field === 'restSeconds' ? 0 : 1} max={field === 'restSeconds' ? 1800 : 100} value={exercise[field] ?? (field === 'restSeconds' ? 90 : exercise.targetReps)} onChange={event => updateDayExercise(dayIndex, exerciseIndex, field, Number(event.target.value))} /></FormField>)}
                      <div className="md:col-span-12"><WorkoutGroupFields value={exercise} onChange={group => setDraftDays(days => days.map((day, di) => di !== dayIndex ? day : {...day, exercises:day.exercises.map((item, ei) => ei===exerciseIndex ? {...item,...group} : item)}))}/></div>
                      <FormField label="Ghi chú riêng cho bài trong giáo án" className="md:col-span-12"><Input maxLength={1000} value={exercise.coachingNote ?? ''} onChange={event => updateDayExercise(dayIndex, exerciseIndex, 'coachingNote', event.target.value)} /></FormField>
                      </div></details>

                      <Button
                        variant="destructive"
                        size="sm"
                        className="md:col-span-2 md:self-end"
                        onClick={() => removeExerciseFromDay(dayIndex, exerciseIndex)}
                        disabled={day.exercises.length === 1}
                      >
                        Xóa
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={addDay}>
              Thêm ngày
            </Button>

            <Button onClick={handleSave} disabled={saveMutation.isPending || exercises.length === 0}>
              {saveMutation.isPending ? "Đang lưu..." : editingPlanId ? "Lưu thay đổi" : "Tạo giáo án"}
            </Button>
            <Button variant="ghost" onClick={() => void closeEditor()} disabled={saveMutation.isPending}>{editingPlanId ? "Hủy chỉnh sửa" : "Đóng"}</Button>
          </div>
        </CardContent>
      </Card>}

      {editorOpen && bulkDay !== null && <Card><CardContent className="space-y-3 p-4"><p className="font-semibold">Chọn nhiều bài cho ngày {bulkDay + 1}</p><Input placeholder="Tìm tên, nhóm cơ, dụng cụ" aria-label="Tìm bài tập để thêm" value={bulkSearch} onChange={event => setBulkSearch(event.target.value)} /><div className="max-h-72 space-y-2 overflow-y-auto">{exercises.filter(item => `${item.name} ${item.muscleGroup} ${item.equipment}`.toLocaleLowerCase().includes(bulkSearch.toLocaleLowerCase())).map(item => <label className="flex items-center gap-2" key={item.id}><input type="checkbox" checked={bulkSelected.includes(item.id)} onChange={event => setBulkSelected(prev => event.target.checked ? [...prev, item.id] : prev.filter(id => id !== item.id))} />{item.name} · {item.muscleGroup}</label>)}</div><Button disabled={!bulkSelected.length} onClick={() => { setDirty(true); setDraftDays(prev => prev.map((day, index) => index !== bulkDay ? day : { ...day, exercises: [...day.exercises, ...bulkSelected.map(id => ({ exerciseId: id, exerciseOrder: 1, targetSets: 3, targetReps: 10, targetWeight: 0, targetRir: 2 }))] })); setBulkDay(null); }}>Thêm {bulkSelected.length} bài</Button><Button variant="outline" onClick={() => setBulkDay(null)}>Hủy</Button></CardContent></Card>}
      {plans.length === 0 ? (
        !editorOpen && !showTemplates && <EmptyState kind="workout" title="Chưa có giáo án" description="Chọn một giáo án mẫu hoặc tự tạo lịch để dùng lại khi bắt đầu buổi tập." actionLabel="Tạo giáo án đầu tiên" onAction={() => { setEditorOpen(true); showEditor(true); }} />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
            {planPagination.paginatedItems.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                isDeleting={deleteMutation.isPending}
                isGenerating={false}
                onEdit={() => void startEditing(plan)}
                onDuplicate={async () => { if (!(await startEditing(plan))) return; setEditingPlanId(null); setFingerprint(null); setName(`${plan.name} (bản sao)`); setDirty(true); }}
                onDelete={async () => {
                  const ok = await confirm({
                    title: "Xóa giáo án?",
                    description: `Giáo án "${plan.name}" sẽ bị xóa.`,
                    confirmText: "Xóa",
                    destructive: true,
                  });
                  if (!ok) {
                    return;
                  }

                  deleteMutation.mutate(plan.id);
                }}
                onGenerate={(dayId) => navigate(`/workouts?planDay=${encodeURIComponent(`${plan.id}:${dayId}`)}`)}
              />
            ))}
          </div>
          <DataPagination
            page={planPagination.page}
            pageSize={planPagination.pageSize}
            totalItems={planPagination.totalItems}
            totalPages={planPagination.totalPages}
            onPageChange={planPagination.setPage}
            onPageSizeChange={planPagination.setPageSize}
          />
        </div>
      )}
    </div>
  );
}

function PlanCard({
  plan,
  isDeleting,
  isGenerating,
  onEdit,
  onDuplicate,
  onDelete,
  onGenerate,
}: {
  plan: WorkoutPlan;
  isDeleting: boolean;
  isGenerating: boolean;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onGenerate: (dayId: string, dayName: string) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>{plan.name}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={onDuplicate}>Nhân bản</Button>
            <Button variant="outline" size="sm" onClick={onEdit}>Chỉnh sửa</Button>
            <Button variant="destructive" size="sm" onClick={onDelete} disabled={isDeleting}>Xóa</Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {plan.days.map((day) => (
          <div key={day.id} className="rounded-xl border p-4">
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="min-w-0 break-words font-semibold">
                Ngày {day.dayOrder}: {day.name}
              </h3>

              <Button size="sm" onClick={() => onGenerate(day.id, day.name)} disabled={isGenerating}>
                Bắt đầu tập
              </Button>
            </div>

            <div className="space-y-3 sm:hidden">
              {day.exercises.map((exercise) => (
                <article key={exercise.id} className="min-w-0 space-y-2 rounded-xl border p-3">
                  <div className="flex items-start gap-3">
                    {exercise.imageUrl && <img src={resolveApiAssetUrl(exercise.imageUrl)} alt={exercise.exerciseName} className="size-12 shrink-0 rounded-lg border object-cover" loading="lazy" />}
                    <div className="min-w-0">
                      <p className="break-words font-semibold">{exercise.exerciseName}</p>
                      <p className="break-words text-xs text-muted-foreground">{exercise.muscleGroup} · {exercise.equipment || "Không dụng cụ"}</p>
                    </div>
                  </div>
                  {exercise.description && <p className="break-words text-xs leading-5 text-muted-foreground">{exercise.description}</p>}
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div><dt className="text-xs text-muted-foreground">Số hiệp</dt><dd>{exercise.targetSets}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Lần lặp/hiệp</dt><dd>{exercise.targetReps}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Mức tạ</dt><dd>{exercise.targetWeight} kg</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Số lần còn có thể lặp</dt><dd>{exercise.targetRir} RIR</dd></div>
                  </dl>
                </article>
              ))}
            </div>
            <div className="hidden w-full overflow-x-auto sm:block">
              <Table>
                <TableBody>
                  {day.exercises.map((exercise) => (
                    <TableRow key={exercise.id}>
                      <TableCell className="min-w-[260px]">
                        <div className="flex items-start gap-3">
                          {exercise.imageUrl && (
                            <img
                              src={resolveApiAssetUrl(exercise.imageUrl)}
                              alt={exercise.exerciseName}
                              className="size-12 shrink-0 rounded-lg border object-cover"
                              loading="lazy"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="font-medium">{exercise.exerciseName}</p>
                            {exercise.description && (
                              <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                                {exercise.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{exercise.muscleGroup}</TableCell>
                      <TableCell>{exercise.equipment || "Không dụng cụ"}</TableCell>
                    <TableCell>{exercise.targetSets} hiệp</TableCell>
                    <TableCell>{exercise.targetReps} lần</TableCell>
                      <TableCell>{exercise.targetWeight}kg</TableCell>
                      <TableCell>RIR {exercise.targetRir}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function ExercisePreview({ exercise }: { exercise?: Exercise }) {
  if (!exercise) {
    return (
      <div className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground md:col-span-8">
        Chọn một bài tập để xem nhóm cơ, dụng cụ và hướng dẫn thực hiện.
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-3 rounded-xl border bg-slate-50 p-3 sm:grid-cols-[6rem_minmax(0,1fr)] md:col-span-8">
      <div className="flex aspect-square w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-card">
        {exercise.imageUrl ? (
          <a
            href={resolveApiAssetUrl(exercise.imageUrl)}
            target="_blank"
            rel="noreferrer"
            className="block size-full"
            title="Mở ảnh bài tập"
          >
            <img
              src={resolveApiAssetUrl(exercise.imageUrl)}
              alt={exercise.name}
              className="size-full object-cover transition-transform hover:scale-105"
              loading="lazy"
            />
          </a>
        ) : (
          <div className="px-2 text-center text-xs leading-5 text-muted-foreground">
            <span className="block text-2xl" aria-hidden="true">🖼️</span>
            Chưa có ảnh
          </div>
        )}
      </div>
      <div className="min-w-0 space-y-2">
        <p className="truncate text-sm font-semibold">{exercise.name}</p>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-medium text-emerald-800">
            Nhóm cơ: {exercise.muscleGroup || "Chưa cập nhật"}
          </span>
          <span className="rounded-full bg-slate-200 px-2.5 py-1 font-medium text-slate-700">
            Dụng cụ: {exercise.equipment || "Không dụng cụ"}
          </span>
        </div>
        <p className="text-sm leading-5 text-muted-foreground">
          {exercise.description || "Bài tập này chưa có mô tả hoặc ghi chú hướng dẫn."}
        </p>
        {!exercise.imageUrl && (
          <p className="text-xs text-amber-700">
            Có thể bổ sung ảnh cho bài tập này tại Kho bài tập.
          </p>
        )}
      </div>
    </div>
  );
}
