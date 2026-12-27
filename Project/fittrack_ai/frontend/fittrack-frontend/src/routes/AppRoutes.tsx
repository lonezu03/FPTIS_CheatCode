import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import AdminRoute from "./AdminRoute";
import AppLayout from "../components/AppLayout";
import PageLoading from "../components/common/PageLoading";
import FeatureRoute from "./FeatureRoute";

const LoginPage = lazy(() => import("../pages/LoginPage"));
const AuthRecoveryPage = lazy(() => import("../pages/AuthRecoveryPage"));
const DashboardPage = lazy(() => import("../pages/DashboardPage"));
const WorkoutPage = lazy(() => import("../pages/WorkoutPage"));
const WorkoutPlansPage = lazy(() => import("../pages/WorkoutPlansPage"));
const ExercisesPage = lazy(() => import("../pages/ExercisesPage"));
const FoodsPage = lazy(() => import("../pages/FoodsPage"));
const NutritionPage = lazy(() => import("../pages/NutritionPage"));
const BodyTrackingPage = lazy(() => import("../pages/BodyTrackingPage"));
const WeeklyReportPage = lazy(() => import("../pages/WeeklyReportPage"));
const AchievementsPage = lazy(() => import("../pages/AchievementsPage"));
const ProfilePage = lazy(() => import("../pages/ProfilePage"));
const HealthPage = lazy(() => import("../pages/HealthPage"));
const LunchPage = lazy(() => import("../pages/LunchPage"));
const AdminLunchPage = lazy(() => import("../pages/AdminLunchPage"));
const AdminUsersPage = lazy(() => import("../pages/AdminUsersPage"));
const AdminNotificationsPage = lazy(() => import("../pages/AdminNotificationsPage"));
const AdminNotificationPlaybooksPage = lazy(() => import("../pages/AdminNotificationPlaybooksPage"));
const TodoPage = lazy(() => import("../pages/TodoPage"));
const SchedulePage = lazy(() => import("../pages/SchedulePage"));
const ImportantDatesPage = lazy(() => import("../pages/ImportantDatesPage"));
const MedicinesPage = lazy(() => import("../pages/MedicinesPage"));
const QuotesPage = lazy(() => import("../pages/QuotesPage"));
const FinancePage = lazy(() => import("../pages/FinancePage"));
const JournalPage = lazy(() => import("../pages/JournalPage"));
const RentalsPage = lazy(() => import("../pages/RentalsPage"));
const AdminJournalPromptsPage = lazy(() => import("../pages/AdminJournalPromptsPage"));
const ChangePasswordPage = lazy(() => import("../pages/ChangePasswordPage"));
const MealPlanningPage = lazy(() => import('../pages/MealPlanningPage'));
const PersonalTrackingPage = lazy(() => import('../pages/PersonalTrackingPage'));
const SavingsGoalsPage = lazy(() => import('../pages/SavingsGoalsPage'));
const TemplateSharingPage = lazy(() => import('../pages/TemplateSharingPage'));
const PantryPage = lazy(() => import('../pages/PantryPage'));
const PurchasePricesPage = lazy(() => import('../pages/PurchasePricesPage'));
const SharedExpensesPage = lazy(() => import('../pages/SharedExpensesPage'));
const TrainingComparisonPage = lazy(() => import('../pages/TrainingComparisonPage'));
const FocusPage = lazy(() => import('../pages/FocusPage'));
const PersonalMonthlyReportPage = lazy(() => import('../pages/PersonalMonthlyReportPage'));
const MusicPracticePage = lazy(() => import('../pages/MusicPracticePage'));
const MusicGuitarPage = lazy(() => import('../pages/MusicGuitarPage'));
const MusicFlutePage = lazy(() => import('../pages/MusicFlutePage'));
const MusicToolsPage = lazy(() => import('../pages/MusicToolsPage'));
const GoalsPage = lazy(() => import('../pages/GoalsPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoading />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/verify-email" element={<AuthRecoveryPage />} />
          <Route path="/forgot-password" element={<AuthRecoveryPage />} />
          <Route path="/reset-password" element={<AuthRecoveryPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/change-password" element={<ChangePasswordPage />} />
            <Route element={<AppLayout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route element={<FeatureRoute feature="lunchEnabled" />}>
                <Route path="/lunch" element={<LunchPage />} />
              </Route>
              <Route element={<FeatureRoute feature="fitnessEnabled" />}>
                <Route path="/workouts" element={<WorkoutPage />} />
                <Route path="/workout-plans" element={<WorkoutPlansPage />} />
                <Route path="/exercises" element={<ExercisesPage />} />
                <Route path="/achievements" element={<AchievementsPage />} />
                <Route path="/training-goals" element={<PersonalTrackingPage section="goals" kind="WORKOUT" key="goals-WORKOUT" />} />
                <Route path="/training-comparison" element={<TrainingComparisonPage />} />
              </Route>
              <Route element={<FeatureRoute feature="healthEnabled" />}>
                <Route path="/foods" element={<FoodsPage />} />
                <Route path="/nutrition" element={<NutritionPage />} />
                <Route path="/body" element={<BodyTrackingPage />} />
                <Route path="/reports/weekly" element={<WeeklyReportPage />} />
                <Route path="/health" element={<HealthPage />} />
                <Route path="/medicines" element={<MedicinesPage />} />
                <Route path="/meal-planning" element={<MealPlanningPage />} />
                <Route path="/pantry" element={<PantryPage />} />
                <Route element={<FeatureRoute feature="financeEnabled" />}><Route path="/purchase-prices" element={<PurchasePricesPage />} /></Route>
                <Route path="/personal-goals" element={<PersonalTrackingPage section="goals" kind="BODY" key="goals-BODY" />} />
                <Route path="/recovery" element={<PersonalTrackingPage section="recovery" key="recovery-BODY" />} />
              </Route>
              <Route path="/profile" element={<ProfilePage />} />
              {/* Needs any of three modules, so the page itself shows only the permitted groups. */}
              <Route path="/goals" element={<GoalsPage />} />
              <Route element={<FeatureRoute feature="quoteEnabled" />}>
                <Route path="/quotes" element={<QuotesPage />} />
              </Route>
              <Route element={<FeatureRoute feature="financeEnabled" />}>
                <Route path="/finance" element={<FinancePage />} />
                <Route path="/finance/savings" element={<SavingsGoalsPage />} />
                <Route path="/finance/shared" element={<SharedExpensesPage />} />
              </Route>
              <Route element={<FeatureRoute feature="rentalEnabled" />}>
                <Route path="/rentals" element={<RentalsPage />} />
              </Route>
              <Route element={<FeatureRoute feature="journalEnabled" />}>
                <Route path="/journal" element={<JournalPage />} />
              </Route>
              <Route element={<FeatureRoute feature="todoEnabled" />}><Route path="/todos" element={<TodoPage />} /><Route path="/habits" element={<PersonalTrackingPage section="habits" key="habits-BODY" />} /><Route path="/focus" element={<FocusPage />} /></Route>
              <Route path="/reports/monthly" element={<PersonalMonthlyReportPage />} />
              <Route path="/template-sharing" element={<TemplateSharingPage />} />
              <Route path="/music" element={<MusicPracticePage />} />
              <Route path="/music/guitar" element={<MusicGuitarPage />} />
              <Route path="/music/flute" element={<MusicFlutePage />} />
              <Route path="/music/tools" element={<MusicToolsPage />} />
              <Route element={<FeatureRoute feature="scheduleEnabled" />}><Route path="/schedule" element={<SchedulePage />} /><Route path="/important-dates" element={<ImportantDatesPage />} /></Route>

              <Route element={<AdminRoute />}>
                <Route path="/admin/lunch" element={<AdminLunchPage />} />
                <Route path="/admin/users" element={<AdminUsersPage />} />
                <Route path="/admin/notifications" element={<AdminNotificationsPage />} />
                <Route path="/admin/notification-playbooks" element={<AdminNotificationPlaybooksPage />} />
                <Route path="/admin/journal-prompts" element={<AdminJournalPromptsPage />} />
              </Route>

              {/* Unknown addresses keep the menu and suggest the closest pages instead of a silent redirect. */}
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

function RouteLoading() {
  return (
    <div className="mx-auto w-full max-w-[1600px] p-5 sm:p-8">
      <PageLoading />
    </div>
  );
}
