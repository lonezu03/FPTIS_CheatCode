import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { completeTodo, snoozeTodo } from "@/api/todo.api";
import { useAuthStore } from "@/store/auth.store";
import { canUseFeature } from "@/lib/feature-access";
import { notificationTarget } from "./notification-target";

import {
  getLunchNotifications,
  lunchKeys,
  markAllLunchNotificationsRead,
  markLunchNotificationRead,
  type LunchNotification,
} from "@/api/lunch.api";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { formatDateTime, getApiErrorMessage } from "@/lib/format";
import { shiftDay, vietnamToday } from "@/lib/vietnam-time";

export default function NotificationBell() {
  const user = useAuthStore(state => state.user);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [completedIds, setCompletedIds] = useState<Set<string>>(() => new Set());
  const query = useQuery({
    queryKey: lunchKeys.notifications(),
    queryFn: getLunchNotifications,
    refetchInterval: 20_000,
    staleTime: 10_000,
  });
  const readMutation = useMutation({
    mutationFn: markLunchNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: lunchKeys.notifications() }),
    onError: error => toast.error(getApiErrorMessage(error, 'Không thể đánh dấu đã đọc')),
  });
  const readAllMutation = useMutation({
    mutationFn: markAllLunchNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: lunchKeys.notifications() }),
    onError: error => toast.error(getApiErrorMessage(error, 'Không thể đánh dấu đã đọc')),
  });
  const actionMutation = useMutation({
    mutationFn: async ({ id, snooze }: { id: string; snooze: boolean; notificationId: string }) => snooze ? snoozeTodo(id, 10) : completeTodo(id),
    onSuccess: (_data, variables) => {
      toast.success(variables.snooze ? 'Sẽ nhắc lại sau 10 phút' : 'Đã hoàn thành công việc');
      if (!variables.snooze) setCompletedIds(previous => new Set([...previous, variables.id]));
      readMutation.mutate(variables.notificationId);
      for (const key of ['todos', 'calendar', 'dashboard-today']) void queryClient.invalidateQueries({ queryKey: [key] });
    },
    onError: error => toast.error(getApiErrorMessage(error, 'Không thể xử lý công việc')),
  });

  const openNotification = (notification: LunchNotification) => {
    if (!notification.readAt) readMutation.mutate(notification.id);
    void queryClient.invalidateQueries({ queryKey: lunchKeys.today() });
    void queryClient.invalidateQueries({ queryKey: lunchKeys.transactions() });
    void queryClient.invalidateQueries({ queryKey: lunchKeys.paymentRequests() });
    setOpen(false);
    navigate(notificationTarget(notification, user));
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Thông báo">
          <Bell className="size-5" />
          {(query.data?.unreadCount ?? 0) > 0 && (
            <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
              {Math.min(query.data?.unreadCount ?? 0, 99)}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <div className="flex items-center justify-between gap-3 pr-9">
            <SheetTitle>Thông báo</SheetTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => readAllMutation.mutate()}
              disabled={readAllMutation.isPending || !(query.data?.unreadCount)}
            >
              <CheckCheck className="size-4" />
              Đọc tất cả
            </Button>
          </div>
        </SheetHeader>
        <div className="space-y-2 px-4 pb-6">
          {(query.data?.notifications.length ?? 0) > 0 && (
            <div className="flex gap-2" role="group" aria-label="Lọc thông báo">
              {[false, true].map((value) => (
                <button key={String(value)} type="button" aria-pressed={unreadOnly === value} onClick={() => setUnreadOnly(value)}
                  className={`min-h-10 rounded-full border px-3.5 text-xs font-semibold ${unreadOnly === value ? "border-emerald-700 bg-emerald-700 text-white" : "bg-background text-muted-foreground"}`}>
                  {value ? `Chưa đọc (${query.data?.unreadCount ?? 0})` : "Tất cả"}
                </button>
              ))}
            </div>
          )}
          {unreadOnly && query.data?.unreadCount === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Bạn đã đọc hết thông báo.</p>}
          {query.isLoading ? <p className="p-6 text-sm text-muted-foreground">Đang tải thông báo...</p> : query.isError ? <div className="rounded-xl border p-4"><p className="text-sm">Không thể tải thông báo.</p><Button variant="outline" className="mt-2" onClick={() => void query.refetch()}>Thử lại</Button></div> : (query.data?.notifications ?? []).length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              Chưa có thông báo.
            </p>
          ) : (
            groupByDay((query.data?.notifications ?? []).filter((item) => !unreadOnly || !item.readAt)).map(([label, items]) => <section key={label} aria-label={label} className="space-y-2">
              <h3 className="pt-2 text-xs font-semibold text-muted-foreground">{label}</h3>
              {items.map((notification) => (
              <article key={notification.id} className={`overflow-hidden rounded-xl border ${notification.readAt ? "" : "border-emerald-200"}`}>
              <button
                type="button"
                onClick={() => openNotification(notification)}
                className={[
                  "w-full p-3 text-left transition hover:bg-muted/60",
                  notification.readAt ? "bg-card" : "bg-emerald-50/60",
                ].join(" ")}
              >
                <div className="flex items-start gap-2">
                  {!notification.readAt && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-emerald-500" />}
                  <span>
                    <span className="block text-sm font-semibold">{notification.title}</span>
                    <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                      {notification.message}
                    </span>
                    <span className="mt-1 block text-[11px] text-muted-foreground">
                      {formatDateTime(notification.createdAt)}
                    </span>
                  </span>
                </div>
              </button>
              {notification.referenceType === 'TODO' && notification.referenceId && !completedIds.has(notification.referenceId) && canUseFeature(user, 'todoEnabled') && <div className="flex flex-wrap gap-2 border-t p-2">
                <Button size="sm" variant="outline" disabled={actionMutation.isPending} onClick={() => actionMutation.mutate({ id: notification.referenceId!, snooze: false, notificationId: notification.id })}>Hoàn thành</Button>
                <Button size="sm" variant="outline" disabled={actionMutation.isPending} onClick={() => actionMutation.mutate({ id: notification.referenceId!, snooze: true, notificationId: notification.id })}>Nhắc lại 10 phút</Button>
              </div>}
              </article>
              ))}
            </section>)
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Newest first; the server sends local Vietnamese time without a zone. */
function groupByDay(notifications: LunchNotification[]): Array<[string, LunchNotification[]]> {
  const today = vietnamToday();
  const yesterday = shiftDay(today, -1);
  const groups: Record<string, LunchNotification[]> = { "Hôm nay": [], "Hôm qua": [], "Trước đó": [] };
  for (const item of notifications) {
    const day = item.createdAt.slice(0, 10);
    groups[day >= today ? "Hôm nay" : day === yesterday ? "Hôm qua" : "Trước đó"].push(item);
  }
  return Object.entries(groups).filter(([, items]) => items.length > 0);
}
