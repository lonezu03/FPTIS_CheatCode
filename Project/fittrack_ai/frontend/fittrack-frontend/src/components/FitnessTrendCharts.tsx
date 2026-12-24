import { Activity, Dumbbell, Scale } from "lucide-react";
import type { ProgressPoint } from "../api/dashboard.api";
import BodyTrendChart from "./charts/BodyTrendChart";
import IntakeChart from "./charts/IntakeChart";
import EmptyState from "./common/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function FitnessTrendCharts({ points }: { points: ProgressPoint[] }) {
  const bodyPoints = points
    .filter((point) => point.weight != null || point.waist != null);
  const activityPoints = points
    .filter((point) => point.calories > 0 || point.protein > 0 || point.workoutCount > 0)
    .slice(-14);

  const mealDays = activityPoints.filter((point) => point.calories > 0 || point.protein > 0).length;
  const workoutDays = activityPoints.filter((point) => point.workoutCount > 0).length;

  return (
    <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
      <Card className="overflow-hidden">
        <CardHeader className="gap-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Scale className="size-5 text-emerald-600" />
                Chỉ số cơ thể
              </CardTitle>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
              {bodyPoints.length} lần đo
            </span>
          </div>
        </CardHeader>

        <CardContent>
          <BodyTrendChart points={bodyPoints} />
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader className="gap-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="size-5 text-blue-600" />
                Dinh dưỡng và luyện tập
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">14 ngày có hoạt động gần nhất</p>
            </div>
            <div className="flex gap-2 text-xs">
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
                {mealDays} ngày ăn
              </span>
              <span className="flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 font-medium text-blue-700">
                <Dumbbell className="size-3" />
                {workoutDays} ngày tập
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {activityPoints.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu hoạt động"
              description="Ghi bữa ăn hoặc buổi tập để xem xu hướng tại đây."
            />
          ) : <IntakeChart days={activityPoints} />}
        </CardContent>
      </Card>
    </div>
  );
}
