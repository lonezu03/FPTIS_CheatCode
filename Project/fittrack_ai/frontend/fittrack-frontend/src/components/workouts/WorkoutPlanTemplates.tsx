import { useQuery } from "@tanstack/react-query";
import { resolveApiAssetUrl } from "@/api/axios";
import { getWorkoutPlanTemplates, type WorkoutPlanTemplate } from "@/api/workout-plan.api";
import { Button } from "@/components/ui/button";

type Props = {
  owner: string;
  onSelect: (plan: WorkoutPlanTemplate) => void;
};

export default function WorkoutPlanTemplates({ owner, onSelect }: Props) {
  const templates = useQuery({
    queryKey: ["workout-plan-templates", owner],
    queryFn: getWorkoutPlanTemplates,
    retry: false,
  });

  if (templates.isPending) return <p role="status">Đang tải giáo án mẫu…</p>;
  if (templates.isError) return (
    <div className="flex flex-wrap items-center gap-3" role="alert">
      Không thể tải giáo án mẫu.
      <Button variant="outline" onClick={() => void templates.refetch()}>Thử lại</Button>
    </div>
  );
  if (!templates.data.length) return <p>Chưa có mẫu phù hợp với các bài tập đang dùng. Bạn vẫn có thể tự tạo giáo án.</p>;

  return (
    <section aria-label="Giáo án mẫu" className="space-y-3">
      <p className="text-sm text-muted-foreground">Chọn mẫu để chỉnh bài, số hiệp và mức tạ trước khi lưu. Khởi động nhẹ trước buổi tập và dừng nếu thấy đau.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {templates.data.map(plan => {
          const cover = plan.days.flatMap(day => day.exercises).find(item => item.imageUrl)?.imageUrl;
          return (
            <article key={plan.name} className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
              <div className="flex items-start gap-3">
                {cover && <img className="size-20 shrink-0 rounded-xl object-cover" alt="" src={resolveApiAssetUrl(cover)} />}
                <div>
                  <h3 className="font-semibold">{plan.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
                </div>
              </div>
              <details className="text-sm">
                <summary className="cursor-pointer font-medium">Xem {plan.days.length} buổi tập</summary>
                {plan.days.map(day => (
                  <div key={day.dayOrder} className="mt-3">
                    <h4 className="font-medium">{day.name}</h4>
                    <ul className="mt-1 divide-y">
                      {day.exercises.map(item => (
                        <li key={item.exerciseOrder} className="flex items-center justify-between gap-2 py-2">
                          <span>{item.exerciseName}</span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">{item.targetSets} × {item.targetReps} · nghỉ {item.restSeconds} giây</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </details>
              <Button variant="outline" className="mt-auto" aria-label={`Dùng mẫu ${plan.name}`} onClick={() => onSelect(plan)}>Dùng mẫu này</Button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
