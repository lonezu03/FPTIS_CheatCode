import { useEffect, useState, type PropsWithChildren } from "react";
import { RefreshCw, WifiOff } from "lucide-react";
import { refreshSessionApi } from "../api/auth.api";
import { SessionRefreshError } from "../api/session-refresh";
import { useAuthStore } from "../store/auth.store";
import { Button } from "@/components/ui/button";

const PUBLIC_PATHS = ["/login", "/verify-email", "/forgot-password", "/reset-password"];
const SLOW_AFTER_MS = 4_000;

export default function SessionBootstrap({ children }: PropsWithChildren) {
  const initialized = useAuthStore((state) => state.initialized);
  const [attempt, setAttempt] = useState(0);
  const [unreachable, setUnreachable] = useState(false);
  const [slow, setSlow] = useState(false);
  // A visitor who was never signed in here can use the sign-in pages while the server wakes up.
  const [visitor] = useState(() => !useAuthStore.getState().user && PUBLIC_PATHS.includes(window.location.pathname));

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;
    refreshSessionApi()
      .then((session) => {
        if (!active) return;
        useAuthStore.getState().setSession(session.token, session);
        useAuthStore.getState().setInitialized(true);
      })
      .catch((error) => {
        if (!active) return;
        // The visitor signed in by hand before this answer arrived: keep that new session.
        if (useAuthStore.getState().token) {
          useAuthStore.getState().setInitialized(true);
          return;
        }
        // The server could not be reached (cold start, 5xx, rate limit). Keep the
        // stored session and let the user retry instead of logging them out.
        if (error instanceof SessionRefreshError && !error.sessionInvalid && useAuthStore.getState().user) {
          setUnreachable(true);
          return;
        }
        useAuthStore.getState().logout();
        useAuthStore.getState().setInitialized(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  if (visitor) return children;

  if (!initialized && unreachable) {
    return (
      <div className="grid min-h-screen place-items-center bg-background p-5">
        <section role="alert" className="w-full max-w-md rounded-3xl border bg-card p-7 text-center shadow-xl">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-amber-100 text-amber-700">
            <WifiOff className="size-6" />
          </span>
          <h1 className="mt-5 text-xl font-semibold tracking-tight">Chưa kết nối được máy chủ</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Máy chủ có thể đang khởi động lại. Phiên đăng nhập của bạn vẫn được giữ; hãy thử lại sau vài giây.
          </p>
          <div className="mt-6 grid gap-2">
            <Button
              onClick={() => {
                setUnreachable(false);
                setAttempt((value) => value + 1);
              }}
            >
              <RefreshCw className="size-4" />
              Thử lại
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                useAuthStore.getState().logout();
                useAuthStore.getState().setInitialized(true);
              }}
            >
              Đăng nhập lại
            </Button>
          </div>
        </section>
      </div>
    );
  }

  if (!initialized) {
    return (
      <div role="status" className="grid min-h-screen place-content-center gap-2 p-5 text-center text-sm text-muted-foreground">
        <p>Đang khôi phục phiên đăng nhập...</p>
        {slow && <p>Máy chủ đang khởi động, có thể mất đến một phút.</p>}
      </div>
    );
  }
  return children;
}
