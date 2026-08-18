import { BrowserRouter, HashRouter, Routes, Route, useLocation } from 'react-router-dom'
import AppHeader from '@/components/layout/AppHeader'
import AppSidebar from '@/components/layout/AppSidebar'
import OnboardingGuide from '@/components/onboarding/OnboardingGuide'
import GoalProgressBar from '@/components/onboarding/GoalProgressBar'
import RequireAuth from '@/components/auth/RequireAuth'
import PageTransition from '@/components/motion/PageTransition'
import HomeView from '@/views/HomeView'
import DashboardView from '@/views/DashboardView'
import GardenView from '@/views/GardenView'
import TimerView from '@/views/TimerView'
import TasksView from '@/views/TasksView'
import ReviewView from '@/views/ReviewView'
import SocialView from '@/views/SocialView'
import ShopView from '@/views/ShopView'
import AchievementView from '@/views/AchievementView'
import UsageView from '@/views/UsageView'
import CarvingView from '@/views/CarvingView'
import MarketView from '@/views/MarketView'
import LoginView from '@/views/LoginView'
import GlobalSoundHost from '@/components/timer/GlobalSoundHost'
import { useGardenFeedback } from '@/hooks/useGardenFeedback'

/** Inner routes with page transition */
function AppRoutes() {
  const location = useLocation();
  return (
    <PageTransition routeKey={location.pathname}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<HomeView />} />
        <Route path="/dashboard" element={<DashboardView />} />
        <Route path="/garden" element={<GardenView />} />
        <Route path="/timer" element={<TimerView />} />
        <Route path="/tasks" element={<TasksView />} />
        <Route path="/review" element={<ReviewView />} />
        <Route path="/social" element={<SocialView />} />
        <Route path="/shop" element={<ShopView />} />
        <Route path="/achievements" element={<AchievementView />} />
        <Route path="/usage" element={<UsageView />} />
        <Route path="/carving" element={<CarvingView />} />
        <Route path="/market" element={<MarketView />} />
      </Routes>
    </PageTransition>
  );
}

export default function App() {
  /* M1: 全局花园即时反馈 — 任务/番茄钟完成立即驱动花园成长 */
  useGardenFeedback();

  // Electron 通过 file:// 加载时 BrowserRouter 无法匹配路由（pathname 是文件路径），
  // 此时改用 HashRouter；Web 部署（http/https）继续使用 BrowserRouter。
  const isFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const Router = isFileProtocol ? HashRouter : BrowserRouter;

  return (
    <Router>
      <Routes>
        {/* ── 登录页（独立布局，无侧栏/顶栏） ── */}
        <Route path="/login" element={<LoginView />} />

        {/* ── 受保护页面（需要登录） ── */}
        <Route
          path="/*"
          element={
            <RequireAuth>
              <div className="app-layout">
                <GlobalSoundHost />
                <OnboardingGuide />
                <AppHeader />
                <AppSidebar />
                <main className="main-content">
                  <GoalProgressBar />
                  <AppRoutes />
                </main>
              </div>
            </RequireAuth>
          }
        />
      </Routes>
    </Router>
  )
}
