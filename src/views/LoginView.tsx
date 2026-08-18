import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth';
import { useUserStore } from '@/stores/user';
import { useCurrencyStore } from '@/stores/currency';
import { wxLogin, sendSmsCode, verifySmsCode } from '@/services/authApi';
import { verifyDevPassphrase, DEV_TRIGGER_CLICKS, DEV_TRIGGER_WINDOW_MS } from '@/config/devAccess';

/* ── 常量 ─ */
const PHONE_REGEX = /^1[3-9]\d{9}$/;
const CODE_LENGTH = 6;
const COUNTDOWN_SECONDS = 60;

type LoginTab = 'wechat' | 'sms';

const LoginView: React.FC = () => {
  const navigate = useNavigate();

  /* ── stores ── */
  const login = useAuthStore((s) => s.login);
  const updateProfile = useUserStore((s) => s.updateProfile);
  const forceSetBalance = useCurrencyStore((s) => s.forceSetBalance);

  /* ── local state ── */
  const [activeTab, setActiveTab] = useState<LoginTab>('wechat');

  // WeChat
  const [wxLoading, setWxLoading] = useState(false);
  const [showWxModal, setShowWxModal] = useState(false);

  // SMS
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [smsSending, setSmsSending] = useState(false);
  const [smsLoading, setSmsLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [phoneError, setPhoneError] = useState('');
  const [codeError, setCodeError] = useState('');
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  /* ── 隐藏开发者入口状态 ── */
  const [titleClicks, setTitleClicks] = useState(0);
  const [titleClickTimer, setTitleClickTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [showDevModal, setShowDevModal] = useState(false);
  const [devPassphrase, setDevPassphrase] = useState('');
  const [devVerifying, setDevVerifying] = useState(false);
  const [devError, setDevError] = useState('');

  /* ── auto-dismiss toast ─ */
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  /* ── countdown cleanup ─ */
  useEffect(() => {
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, []);

  /* ── countdown tick ─ */
  useEffect(() => {
    if (countdown <= 0) return;
    countdownRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (countdownRef.current) clearInterval(countdownRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [countdown]);

  /* ── WeChat login flow ── */
  const handleWxLogin = useCallback(async () => {
    setWxLoading(true);
    setShowWxModal(true);

    try {
      const result = await wxLogin();

      login({
        loginMethod: 'wechat',
        userId: result.openid,
        openid: result.openid,
        role: 'user',
      });

      updateProfile({ name: result.nickname, avatar: result.avatar });

      setToast({ message: '微信登录成功！', type: 'success' });
      setShowWxModal(false);
      setTimeout(() => navigate('/', { replace: true }), 500);
    } catch {
      setToast({ message: '微信授权失败，请重试', type: 'error' });
      setShowWxModal(false);
    } finally {
      setWxLoading(false);
    }
  }, [login, updateProfile, navigate]);

  /* ─ SMS: send code ── */
  const handleSendCode = useCallback(async () => {
    setPhoneError('');

    if (!PHONE_REGEX.test(phone)) {
      setPhoneError('请输入正确的手机号');
      return;
    }

    setSmsSending(true);
    try {
      await sendSmsCode(phone);
      setToast({ message: '验证码已发送，请查看手机', type: 'success' });
      setCountdown(COUNTDOWN_SECONDS);
    } catch {
      setToast({ message: '验证码发送失败，请重试', type: 'error' });
    } finally {
      setSmsSending(false);
    }
  }, [phone]);

  /* ── SMS: verify + login ── */
  const handleSmsLogin = useCallback(async () => {
    setPhoneError('');
    setCodeError('');

    if (!PHONE_REGEX.test(phone)) {
      setPhoneError('请输入正确的手机号');
      return;
    }
    if (code.length !== CODE_LENGTH) {
      setCodeError(`请输入 ${CODE_LENGTH} 位验证码`);
      return;
    }

    setSmsLoading(true);
    try {
      const result = await verifySmsCode(phone, code);

      login({
        loginMethod: 'sms',
        userId: result.userId,
        phone,
        role: 'user',
      });

      updateProfile({ name: result.nickname, avatar: result.avatar });

      setToast({ message: '登录成功！', type: 'success' });
      setTimeout(() => navigate('/', { replace: true }), 500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '验证码错误';
      setCodeError(msg);
    } finally {
      setSmsLoading(false);
    }
  }, [phone, code, login, updateProfile, navigate]);

  /* ── 隐藏入口：连续点击标题触发 ── */
  const handleTitleClick = useCallback(() => {
    setTitleClicks((prev) => {
      const next = prev + 1;
      // 清除旧定时器
      if (titleClickTimer) clearTimeout(titleClickTimer);
      // 设置新定时器：窗口期内未完成则重置
      const timer = setTimeout(() => setTitleClicks(0), DEV_TRIGGER_WINDOW_MS);
      setTitleClickTimer(timer);
      // 达到触发次数
      if (next >= DEV_TRIGGER_CLICKS) {
        clearTimeout(timer);
        setTitleClicks(0);
        setShowDevModal(true);
        setDevPassphrase('');
        setDevError('');
      }
      return next;
    });
  }, [titleClickTimer]);

  /* ── 开发者口令校验 ── */
  const handleDevVerify = useCallback(async () => {
    if (!devPassphrase.trim()) {
      setDevError('请输入口令');
      return;
    }
    setDevVerifying(true);
    setDevError('');
    try {
      const ok = await verifyDevPassphrase(devPassphrase.trim());
      if (!ok) {
        setDevError('口令不正确');
        setDevVerifying(false);
        return;
      }
      // 校验通过 → 执行开发者登录
      login({
        loginMethod: 'developer',
        userId: 'dev-owner',
        role: 'developer',
      });
      updateProfile({ name: '李文豪', avatar: '🧑‍💻' });
      // 开发者资金（开发环境直接发放，生产环境需 developer 角色）
      forceSetBalance(99999, '开发者测试资金');
      setToast({ message: '开发者模式已激活', type: 'success' });
      setShowDevModal(false);
      setDevPassphrase('');
      setDevVerifying(false);
      setTimeout(() => navigate('/', { replace: true }), 500);
    } catch {
      setDevError('校验失败，请重试');
      setDevVerifying(false);
    }
  }, [devPassphrase, login, updateProfile, forceSetBalance, navigate]);

  /* ── 关闭开发者弹窗 ── */
  const handleDevModalClose = useCallback(() => {
    setShowDevModal(false);
    setDevPassphrase('');
    setDevError('');
    setDevVerifying(false);
  }, []);

  /* ================================================================== */
  /*  RENDER                                                            */
  /* ================================================================== */
  return (
    <div
      className="login-view-mobile"
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(180deg, var(--bg-card) 0%, var(--bg-garden) 50%, var(--color-info)33 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-lg)',
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 420,
          padding: 'var(--space-xl)',
        }}
      >
        {/* ── Brand header（连续点击标题 5 次触发开发者入口） ── */}
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-xl)' }}>
          <div style={{ fontSize: '3rem', marginBottom: 'var(--space-sm)' }}>🌱</div>
          <h1
            style={{
              fontSize: '1.5rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              margin: 0,
              cursor: 'default',
              userSelect: 'none',
            }}
            onClick={handleTitleClick}
            title=""
          >
            时间花园
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: 'var(--space-xs)' }}>
            欢迎回到你的时间花园
          </p>
        </div>

        {/* ── Login tabs ─ */}
        <div
          style={{
            display: 'flex',
            gap: 0,
            marginBottom: 'var(--space-lg)',
            borderBottom: '2px solid var(--border-light)',
          }}
        >
          <button
            className="btn btn-ghost"
            style={{
              flex: 1,
              borderRadius: 0,
              borderBottom: activeTab === 'wechat' ? '2px solid var(--color-primary)' : '2px solid transparent',
              marginBottom: '-2px',
              fontWeight: activeTab === 'wechat' ? 600 : 400,
              color: activeTab === 'wechat' ? 'var(--color-primary-dark)' : 'var(--text-muted)',
            }}
            onClick={() => setActiveTab('wechat')}
          >
            微信登录
          </button>
          <button
            className="btn btn-ghost"
            style={{
              flex: 1,
              borderRadius: 0,
              borderBottom: activeTab === 'sms' ? '2px solid var(--color-primary)' : '2px solid transparent',
              marginBottom: '-2px',
              fontWeight: activeTab === 'sms' ? 600 : 400,
              color: activeTab === 'sms' ? 'var(--color-primary-dark)' : 'var(--text-muted)',
            }}
            onClick={() => setActiveTab('sms')}
          >
            手机验证码
          </button>
        </div>

        {/* ── WeChat login panel ── */}
        {activeTab === 'wechat' && (
          <div style={{ textAlign: 'center' }}>
            <button
              className="btn"
              onClick={handleWxLogin}
              disabled={wxLoading}
              style={{
                width: '100%',
                padding: 'var(--space-md)',
                fontSize: '1.05rem',
                fontWeight: 600,
                color: '#fff',
                background: wxLoading ? '#a0d8a8' : '#7ba888',
                border: 'none',
                borderRadius: 'var(--border-radius-md)',
                cursor: wxLoading ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 'var(--space-sm)',
                transition: 'all 0.2s ease',
              }}
            >
              <span style={{ fontSize: '1.3rem' }}>💬</span>
              {wxLoading ? '授权中…' : '微信登录'}
            </button>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginTop: 'var(--space-md)' }}>
              点击即模拟微信授权流程
            </p>
          </div>
        )}

        {/* ── SMS login panel ── */}
        {activeTab === 'sms' && (
          <div>
            {/* Phone input */}
            <div style={{ marginBottom: 'var(--space-md)' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 'var(--space-xs)' }}>
                手机号
              </label>
              <input
                type="tel"
                className="input"
                placeholder="请输入 11 位手机号"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, '').slice(0, 11));
                  setPhoneError('');
                }}
                maxLength={11}
              />
              {phoneError && (
                <div style={{ color: 'var(--color-danger)', fontSize: '0.78rem', marginTop: 'var(--space-xs)' }}>
                  {phoneError}
                </div>
              )}
            </div>

            {/* Code input + send button */}
            <div style={{ marginBottom: 'var(--space-lg)' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 'var(--space-xs)' }}>
                验证码
              </label>
              <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                <input
                  type="text"
                  className="input"
                  placeholder="6 位验证码"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH));
                    setCodeError('');
                  }}
                  maxLength={CODE_LENGTH}
                  style={{ flex: 1 }}
                />
                <button
                  className="btn btn-outline"
                  onClick={handleSendCode}
                  disabled={countdown > 0 || smsSending || !PHONE_REGEX.test(phone)}
                  style={{
                    minWidth: 120,
                    fontSize: '0.85rem',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {smsSending
                    ? '发送中…'
                    : countdown > 0
                      ? `重新获取(${countdown}s)`
                      : '获取验证码'}
                </button>
              </div>
              {codeError && (
                <div style={{ color: 'var(--color-danger)', fontSize: '0.78rem', marginTop: 'var(--space-xs)' }}>
                  {codeError}
                </div>
              )}
            </div>

            {/* Login button */}
            <button
              className="btn btn-primary"
              onClick={handleSmsLogin}
              disabled={smsLoading || code.length !== CODE_LENGTH}
              style={{ width: '100%', padding: 'var(--space-md)', fontSize: '1rem' }}
            >
              {smsLoading ? '登录中…' : '登录'}
            </button>
          </div>
        )}
      </div>

      {/* ================================================================== */}
      {/*  WeChat authorization modal                                       */}
      {/* ================================================================== */}
      {showWxModal && (
        <div className="modal-overlay">
          <div
            className="modal-panel"
            style={{ maxWidth: 320, textAlign: 'center', padding: 'var(--space-xl)' }}
          >
            <div style={{ fontSize: '3.5rem', marginBottom: 'var(--space-md)' }}>💬</div>
            <h3 style={{ color: '#7ba888', marginBottom: 'var(--space-sm)' }}>微信授权</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              正在模拟微信授权流程…
            </p>
            <div
              style={{
                margin: 'var(--space-lg) auto',
                width: 36,
                height: 36,
                border: '3px solid var(--border-light)',
                borderTopColor: '#7ba888',
                borderRadius: '50%',
                animation: 'spin 0.8s linear infinite',
              }}
            />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/*  开发者口令验证弹窗（隐藏入口触发）                                  */}
      {/* ================================================================== */}
      {showDevModal && (
        <div className="modal-overlay" onClick={handleDevModalClose}>
          <div
            className="modal-panel"
            style={{ maxWidth: 360, padding: 'var(--space-xl)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ textAlign: 'center', marginBottom: 'var(--space-md)' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: 'var(--space-sm)' }}>🔐</div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>管理员验证</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: 'var(--space-xs)' }}>
                请输入开发者口令
              </p>
            </div>
            <input
              type="password"
              className="input"
              placeholder="口令"
              value={devPassphrase}
              onChange={(e) => {
                setDevPassphrase(e.target.value);
                setDevError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleDevVerify();
              }}
              style={{ width: '100%', marginBottom: devError ? 'var(--space-xs)' : 'var(--space-md)' }}
              autoFocus
            />
            {devError && (
              <div style={{ color: 'var(--color-danger)', fontSize: '0.78rem', marginBottom: 'var(--space-sm)' }}>
                {devError}
              </div>
            )}
            <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
              <button
                className="btn btn-ghost"
                onClick={handleDevModalClose}
                style={{ flex: 1 }}
                disabled={devVerifying}
              >
                取消
              </button>
              <button
                className="btn btn-primary"
                onClick={handleDevVerify}
                disabled={devVerifying || !devPassphrase.trim()}
                style={{ flex: 1 }}
              >
                {devVerifying ? '验证中…' : '确认'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/*  Toast                                                             */}
      {/* ================================================================== */}
      {toast && (
        <div className="toast-container">
          <div className={`toast ${toast.type}`}>{toast.message}</div>
        </div>
      )}
    </div>
  );
};

export default LoginView;
