import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth';

interface RequireAuthProps {
  children: React.ReactNode;
}

/**
 * 路由守卫：未登录 → 重定向到 /login；已登录访问 /login → 重定向回首页
 */
const RequireAuth: React.FC<RequireAuthProps> = ({ children }) => {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const location = useLocation();

  if (!isLoggedIn) {
    // 未登录 → 跳转到登录页，并记录原始路径（登录后跳回）
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
};

export default RequireAuth;
