import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { getPushSettings, sendTestPush, updatePushPreferences, type PushCategory } from "@/api/push.api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canUseFeature, type FeaturePermission } from "@/lib/feature-access";
import { getApiErrorMessage } from "@/lib/format";
import { activeEndpoint, disablePush, enablePush, pushSupport } from "@/pwa/push";
import { useAuthStore } from "@/store/auth.store";

const categories: Record<PushCategory, { label: string; hint: string; feature?: FeaturePermission }> = {
  LUNCH: { label: "Đặt cơm", hint: "Mở và chốt thực đơn, thanh toán", feature: "lunchEnabled" },
  TODO: { label: "Việc cần làm", hint: "Lời nhắc của từng việc", feature: "todoEnabled" },
  SCHEDULE: { label: "Thời khóa biểu", hint: "Sắp đến lịch", feature: "scheduleEnabled" },
  HEALTH: { label: "Sức khỏe & dinh dưỡng", hint: "Nhắc sức khỏe, thực phẩm sắp hết hạn", feature: "healthEnabled" },
  FINANCE: { label: "Tài chính", hint: "Khoản định kỳ, ngân sách", feature: "financeEnabled" },
  JOURNAL: { label: "Nhật ký", hint: "Nhắc viết; không hiện nội dung câu hỏi", feature: "journalEnabled" },
  SYSTEM: { label: "Thông báo chung", hint: "Tin từ quản trị viên, kết quả duyệt" },
};

/** Browser push: one switch for this browser, and categories shared by every device of the account. */
export default function PushSettingsCard() {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const [support] = useState(pushSupport);
  const userId = user?.userId ?? "";

  const settings = useQuery({ queryKey: ["push-settings"], queryFn: getPushSettings });
  const device = useQuery({
    queryKey: ["push-device", userId],
    queryFn: () => activeEndpoint(userId),
    enabled: support === "supported" && Boolean(userId),
  });
  const endpoint = device.data ?? null;

  const toggle = useMutation({
    mutationFn: async () => (endpoint ? disablePush() : void (await enablePush(userId, settings.data!.publicKey!))),
    onSuccess: () => toast.success(endpoint ? "Đã tắt thông báo đẩy trên trình duyệt này" : "Đã bật thông báo đẩy trên trình duyệt này"),
    onError: (error) => toast.error(getApiErrorMessage(error, "Không thể đổi cài đặt thông báo đẩy")),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["push-device"] }),
  });
  const preference = useMutation({
    mutationFn: updatePushPreferences,
    onSuccess: (next) => queryClient.setQueryData(["push-settings"], next),
    onError: (error) => toast.error(getApiErrorMessage(error, "Không thể lưu loại thông báo")),
  });
  const test = useMutation({
    mutationFn: () => sendTestPush(endpoint!),
    onSuccess: ({ sent }) => (sent ? toast.success("Đã gửi thông báo thử") : toast.error("Dịch vụ thông báo của trình duyệt từ chối. Hãy tắt rồi bật lại.")),
    onError: (error) => toast.error(getApiErrorMessage(error, "Không thể gửi thông báo thử")),
  });

  const blocked = support === "supported" && Notification.permission === "denied";
  const problem =
    support === "needs-install"
      ? "Trên iPhone/iPad: mở bằng Safari, chọn Chia sẻ > Thêm vào MH chính, rồi mở AnCai từ biểu tượng đó để bật thông báo."
      : support === "unsupported"
        ? "Trình duyệt này không hỗ trợ thông báo đẩy."
        : settings.isError
          ? "Không tải được cài đặt thông báo đẩy. Hãy thử lại sau."
          : settings.isSuccess && !settings.data.publicKey
            ? "Máy chủ chưa bật tính năng này. Quản trị viên cần cấu hình khóa thông báo."
            : blocked
              ? "Trình duyệt đang chặn thông báo của trang. Hãy cho phép lại trong cài đặt trang rồi tải lại."
              : null;

  const muted = settings.data?.muted ?? [];
  const visible = (settings.data?.categories ?? []).filter((id) => {
    const category = categories[id];
    return category && (!category.feature || canUseFeature(user, category.feature));
  });

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <CardTitle className="flex items-center gap-2"><BellRing className="size-4" aria-hidden="true" />Thông báo đẩy</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">Nhận thông báo trên thiết bị này cả khi đã đóng trang.</p>
        </div>
        {(!problem || endpoint) && (
          <div className="flex flex-wrap gap-2">
            {endpoint && <Button type="button" variant="outline" disabled={test.isPending} onClick={() => test.mutate()}>Gửi thử</Button>}
            <Button type="button" variant={endpoint ? "outline" : "default"} disabled={toggle.isPending || settings.isLoading || device.isLoading} onClick={() => toggle.mutate()}>
              {toggle.isPending ? "Đang xử lý..." : endpoint ? "Tắt trên trình duyệt này" : "Bật thông báo đẩy"}
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {problem && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{problem}</p>}
        {endpoint && (
          <fieldset disabled={preference.isPending}>
            <legend className="mb-2 text-sm font-medium">Loại thông báo muốn nhận (áp dụng cho mọi thiết bị của bạn)</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {visible.map((id) => (
                <label key={id} className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border p-3">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 accent-emerald-700"
                    checked={!muted.includes(id)}
                    onChange={(event) => preference.mutate(event.target.checked ? muted.filter((item) => item !== id) : [...muted, id])}
                  />
                  <span>
                    <span className="block text-sm font-medium">{categories[id].label}</span>
                    <span className="block text-xs text-muted-foreground">{categories[id].hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </CardContent>
    </Card>
  );
}
