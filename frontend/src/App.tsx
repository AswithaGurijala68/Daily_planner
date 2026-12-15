import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MissPravsAvatar } from './components/DoraemonDecor';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PlannerProvider } from './context/PlannerContext';
import { AuthPage } from './pages/AuthPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { DashboardPage } from './pages/DashboardPage';
import { MonthlyPlannerPage } from './pages/MonthlyPlannerPage';
import { PendingTasksPage } from './pages/PendingTasksPage';
import { PersonalTasksPage } from './pages/PersonalTasksPage';
import { SettingsPage } from './pages/SettingsPage';
import { WeeklyPlannerPage } from './pages/WeeklyPlannerPage';

function ProtectedApp() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center doraemon-sky-bg gap-3">
        <MissPravsAvatar character="doraemon" className="w-16 h-16 animate-float-soft" />
        <p className="text-sm font-bold text-sky-700">Loading MissPravs planner...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/reset-password" element={<AuthPage initialMode="reset" />} />
        <Route path="*" element={<AuthPage initialMode="login" />} />
      </Routes>
    );
  }

  return (
    <PlannerProvider>
      <Layout>
        {(openTaskModal) => (
          <Routes>
            <Route path="/" element={<DashboardPage onOpenTaskModal={openTaskModal} />} />
            <Route path="/weekly" element={<WeeklyPlannerPage onOpenTaskModal={openTaskModal} />} />
            <Route path="/monthly" element={<MonthlyPlannerPage onOpenTaskModal={openTaskModal} />} />
            <Route path="/personal" element={<PersonalTasksPage />} />
            <Route path="/pending" element={<PendingTasksPage onOpenTaskModal={openTaskModal} />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </Layout>
    </PlannerProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ProtectedApp />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
