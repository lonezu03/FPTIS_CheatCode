import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import AppErrorBoundary from "./common/AppErrorBoundary";
import { getProfile } from "../api/user.api";
import { useAuthStore } from "../store/auth.store";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ChevronRight, CircleHelp, Menu, Search, Soup } from "lucide-react";

import NotificationBell from "@/components/notifications/NotificationBell";
import AssistantLauncher from "@/components/assistant/AssistantLauncher";
import { canUseFeature } from "@/lib/feature-access";
import { logoutApi } from "@/api/auth.api";
import { findActive, visibleNavGroups } from "@/lib/navigation";
import { useNavPrefs } from "@/lib/navigation-prefs";
import { toggleTheme } from "@/lib/theme";
import { useOnDemand } from "@/lib/use-on-demand";
import { pausePush, resumePush } from "@/pwa/push";
import TwoPaneNav from "@/components/layout/TwoPaneNav";
import { QuickAddButton } from "@/components/quickadd";
import CommandPalette from "@/components/layout/CommandPalette";
import ModuleTabs from "@/components/layout/ModuleTabs";

// Over a thousand lines of help content: downloaded only when someone opens it.
const loadGuide = () => import("@/components/help/UserGuideDialog").then((module) => module.UserGuideDialog);

export default function AppLayout() {
  const queryClient = useQueryClient();
  const logout = useAuthStore((state) => state.logout);
  const authUser = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { Component: UserGuideDialog, ensure: ensureGuide } = useOnDemand(loadGuide);
  const openGuide = async () => {
    if (await ensureGuide()) setGuideOpen(true);
  };

  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const profile = await getProfile();
      useAuthStore.getState().updateUser({
        userId: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        role: profile.role,
        lunchEnabled: profile.lunchEnabled,
        fitnessEnabled: profile.fitnessEnabled,
        healthEnabled: profile.healthEnabled,
        chatbotEnabled: profile.chatbotEnabled,
        todoEnabled: profile.todoEnabled,
        scheduleEnabled: profile.scheduleEnabled,
        quoteEnabled: profile.quoteEnabled,
        financeEnabled: profile.financeEnabled,
        journalEnabled: profile.journalEnabled,
        rentalEnabled: profile.rentalEnabled === true,
        passwordChangeRequired: profile.passwordChangeRequired,
      });
      return profile;
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: "always",
  });

  const isAdmin = (profileQuery.data?.role ?? authUser?.role) === "ADMIN";
  const guideUser = useMemo(() => {
    const profile = profileQuery.data;
    if (!authUser || !profile) return authUser;
    return {
      ...authUser,
      userId: profile.id,
      email: profile.email,
      fullName: profile.fullName,
      role: profile.role,
      lunchEnabled: profile.lunchEnabled,
      fitnessEnabled: profile.fitnessEnabled,
      healthEnabled: profile.healthEnabled,
      chatbotEnabled: profile.chatbotEnabled,
      todoEnabled: profile.todoEnabled,
      scheduleEnabled: profile.scheduleEnabled,
      quoteEnabled: profile.quoteEnabled,
      financeEnabled: profile.financeEnabled,
      journalEnabled: profile.journalEnabled,
      rentalEnabled: profile.rentalEnabled === true,
      passwordChangeRequired: profile.passwordChangeRequired,
    };
  }, [authUser, profileQuery.data]);
  const visibleGroups = useMemo(() => visibleNavGroups(authUser, isAdmin), [authUser, isAdmin]);
  const active = findActive(visibleGroups, location.pathname);
  const currentPage = active?.item.label ?? "AnCai";
  const { prefs, togglePin } = useNavPrefs(authUser?.userId, active?.group.id ?? null);

  // Ctrl/⌘ + K opens the quick switcher from any page.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setMobileOpen(false);
        setPaletteOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Browser push: keep this browser registered, and open the page a clicked notification points to.
  const userId = authUser?.userId;
  useEffect(() => {
    if (userId) resumePush(userId).catch(() => undefined);
  }, [userId]);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "ancai-open" && typeof event.data.path === "string") navigate(event.data.path);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [navigate]);

  const displayName = profileQuery.data?.fullName || authUser?.fullName || "Thành viên AnCai";
  const initials = getInitials(displayName);
  const todayLabel = new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());

  const handleLogout = async () => {
    try {
      if (userId) await pausePush(userId);
    } catch {
      // Best effort: signing out must never depend on push.
    }
    try {
      await logoutApi();
    } catch {
      // Clearing the local session remains safe when the server is unavailable.
    }
    logout();
    queryClient.clear();
    navigate("/login", { replace: true });
  };

  const navProps = {
    groups: visibleGroups,
    activeGroupId: active?.group.id ?? null,
    pinned: prefs.pinned,
    onTogglePin: togglePin,
    displayName,
    initials,
    onHelp: () => void openGuide(),
    onLogout: handleLogout,
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Liên kết đầu tiên khi nhấn Tab: nhảy qua thanh điều hướng tới nội dung trang (WCAG 2.4.1). */}
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        Bỏ qua đến nội dung chính
      </a>
      <aside aria-label="Thanh điều hướng" className="fixed inset-y-0 left-0 z-50 hidden w-[20.5rem] border-r border-border/70 bg-card lg:block">
        <TwoPaneNav {...navProps} label="Điều hướng chính" />
      </aside>

      <div className="lg:pl-[20.5rem]">
        <header className="sticky top-0 z-40 border-b border-border/70 bg-background/88 backdrop-blur-xl">
          <div className="mx-auto flex h-[4.25rem] max-w-[1600px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" size="icon" className="lg:hidden" aria-label="Mở menu">
                    <Menu className="size-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[22rem] max-w-[calc(100vw-1.5rem)] gap-0 border-none bg-card p-0 [&>button:last-child]:hidden">
                  <SheetHeader className="sr-only">
                    <SheetTitle>Menu AnCai</SheetTitle>
                  </SheetHeader>
                  <TwoPaneNav
                    {...navProps}
                    label="Điều hướng di động"
                    onNavigate={() => setMobileOpen(false)}
                    onHelp={() => {
                      setMobileOpen(false);
                      void openGuide();
                    }}
                    onLogout={() => {
                      setMobileOpen(false);
                      handleLogout();
                    }}
                  />
                </SheetContent>
              </Sheet>

              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="hidden shrink-0 capitalize 2xl:inline">{todayLabel}</span>
                  <span className="hidden 2xl:inline">·</span>
                  <span className="truncate">{active?.group.label ?? "AnCai"}</span>
                </div>
                <p className="truncate text-base font-semibold tracking-tight sm:text-lg">{currentPage}</p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <QuickAddButton />
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-keyshortcuts="Control+K Meta+K"
                className="hidden h-10 w-52 items-center gap-2 rounded-xl border border-input bg-background px-3 text-sm text-muted-foreground transition outline-none hover:border-ring/50 hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:flex 2xl:w-72"
              >
                <Search className="size-4" aria-hidden="true" />
                <span className="flex-1 text-left">Tìm chức năng…</span>
                <kbd className="rounded-md border bg-muted px-1.5 py-0.5 text-[0.65rem] font-medium">Ctrl K</kbd>
              </button>
              <Button type="button" variant="outline" size="icon" className="md:hidden" onClick={() => setPaletteOpen(true)} aria-label="Tìm chức năng">
                <Search className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => void openGuide()}
                aria-label="Mở hướng dẫn sử dụng"
                title="Hướng dẫn sử dụng"
              >
                <CircleHelp className="size-4" />
              </Button>
              <NotificationBell />
              {location.pathname !== "/lunch" && canUseFeature(authUser, "lunchEnabled") && (
                <Button asChild variant="outline" className="hidden border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 sm:inline-flex">
                  <Link to="/lunch">
                    <Soup className="size-4" />
                    Xem menu trưa
                  </Link>
                </Button>
              )}
              <Link
                to="/profile"
                className="flex items-center gap-2 rounded-xl p-1.5 transition hover:bg-muted"
                aria-label={`Mở hồ sơ ${displayName}`}
              >
                <Avatar initials={initials} compact />
                <div className="hidden max-w-36 text-left 2xl:block">
                  <p className="truncate text-xs font-semibold">{displayName}</p>
                  <p className="text-[0.65rem] text-muted-foreground">{isAdmin ? "Admin" : "Thành viên"}</p>
                </div>
                <ChevronRight className="hidden size-3.5 text-muted-foreground 2xl:block" />
              </Link>
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1600px] px-4 pt-5 pb-24 outline-none sm:px-6 sm:py-7 lg:px-8 lg:py-8">
          {/* On desktop the nav panel already lists sibling pages; tabs help on small screens. */}
          {active && <div className="lg:hidden"><ModuleTabs group={active.group} /></div>}
          <AppErrorBoundary key={location.pathname} contained><Outlet /></AppErrorBoundary>
        </main>
      </div>
      {canUseFeature(authUser, "chatbotEnabled") && <AssistantLauncher />}
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        groups={visibleGroups}
        pinned={prefs.pinned}
        onCommand={{ help: () => void openGuide(), logout: handleLogout, theme: toggleTheme }}
      />
      {UserGuideDialog && (
        <UserGuideDialog
          open={guideOpen}
          onOpenChange={setGuideOpen}
          user={guideUser}
          isAdmin={isAdmin}
        />
      )}
    </div>
  );
}

function Avatar({ initials, compact = false }: { initials: string; compact?: boolean }) {
  return (
    <span
      className={[
        "grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-300 to-emerald-500 font-bold text-[#0c2821]",
        compact ? "size-8 text-[0.65rem]" : "size-9 text-xs",
      ].join(" ")}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}
