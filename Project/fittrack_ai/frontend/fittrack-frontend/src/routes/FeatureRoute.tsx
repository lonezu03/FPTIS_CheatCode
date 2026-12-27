import { Link, Outlet } from "react-router-dom";
import { useAuthStore } from "@/store/auth.store";
import { canUseFeature, type FeaturePermission } from "@/lib/feature-access";
import { Button } from "@/components/ui/button";

const featureNames: Record<FeaturePermission, string> = {
  lunchEnabled: "Đặt cơm",
  fitnessEnabled: "Luyện tập",
  healthEnabled: "Dinh dưỡng và sức khỏe",
  chatbotEnabled: "Trợ lý AnCai",
  todoEnabled: "Việc cần làm",
  scheduleEnabled: "Thời khóa biểu",
  quoteEnabled: "Câu nói yêu thích",
  financeEnabled: "Tài chính",
  journalEnabled: "Nhật ký",
  rentalEnabled: "Quản lý nhà trọ",
};

export default function FeatureRoute({ feature }: { feature: FeaturePermission }) {
  const user = useAuthStore((state) => state.user);

  if (canUseFeature(user, feature)) {
    return <Outlet />;
  }
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-5" aria-labelledby="feature-access-title">
      <h1 id="feature-access-title" className="text-xl font-semibold">Chưa có quyền truy cập</h1>
      <p className="text-sm text-muted-foreground">
        Tài khoản của bạn chưa được cấp quyền dùng {featureNames[feature]}. Hãy liên hệ quản trị viên nếu bạn cần truy cập.
      </p>
      <Button asChild variant="outline"><Link to="/dashboard">Về Tổng quan</Link></Button>
    </section>
  );
}
