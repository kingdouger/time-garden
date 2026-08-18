import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserStore } from '@/stores/user';
import { useAuthStore } from '@/stores/auth';
import { clearAllState } from '@/utils/storage';

const AVATAR_OPTIONS = ['🌱', '🌻', '🌸', '🌳', '🌹', '🌵', '🌷', '🦊'];

const LOGIN_METHOD_LABELS: Record<string, string> = {
  wechat: '微信登录',
  sms: '手机验证码',
  developer: '开发者模式',
};

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const name = useUserStore((s) => s.name);
  const avatar = useUserStore((s) => s.avatar);
  const bio = useUserStore((s) => s.bio);
  const updateProfile = useUserStore((s) => s.updateProfile);
  const loginMethod = useAuthStore((s) => s.loginMethod);
  const role = useAuthStore((s) => s.role);
  const logout = useAuthStore((s) => s.logout);

  const [draftName, setDraftName] = useState(name);
  const [draftAvatar, setDraftAvatar] = useState(avatar);
  const [draftBio, setDraftBio] = useState(bio);

  // Sync draft when modal opens
  useEffect(() => {
    if (open) {
      setDraftName(name);
      setDraftAvatar(avatar);
      setDraftBio(bio);
    }
  }, [open, name, avatar, bio]);

  const handleSave = useCallback(() => {
    const trimmedName = draftName.trim();
    if (trimmedName) {
      updateProfile({
        name: trimmedName,
        avatar: draftAvatar,
        bio: draftBio.trim(),
      });
    }
    onClose();
  }, [draftName, draftAvatar, draftBio, updateProfile, onClose]);

  const handleClearData = useCallback(() => {
    if (window.confirm('确定要清除所有数据吗？此操作不可撤销！')) {
      clearAllState();
      window.location.reload();
    }
  }, []);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h3>设置</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="modal-body">
          {/* Account info */}
          <div className="settings-section">
            <h3>账号管理</h3>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-sm)',
                padding: 'var(--space-sm) var(--space-md)',
                background: 'var(--bg-secondary)',
                borderRadius: 'var(--border-radius-sm)',
              }}
            >
              <span style={{ fontSize: '1.4rem' }}>{avatar}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                  {name}
                  {role === 'developer' && (
                    <span
                      style={{
                        marginLeft: 'var(--space-xs)',
                        padding: '1px 6px',
                        fontSize: '0.65rem',
                        fontWeight: 600,
                        color: '#fff',
                        background: '#7ba888',
                        borderRadius: 4,
                      }}
                    >
                      开发者
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {loginMethod ? LOGIN_METHOD_LABELS[loginMethod] ?? '已登录' : '已登录'}
                </div>
              </div>
            </div>
            <button
              className="btn btn-outline"
              style={{ marginTop: 'var(--space-sm)', width: '100%', color: 'var(--color-danger)', fontSize: '0.85rem' }}
              onClick={() => {
                logout();
                onClose();
                navigate('/login', { replace: true });
              }}
            >
              退出登录
            </button>
          </div>

          {/* Name */}
          <div className="settings-section">
            <h3>昵称</h3>
            <input
              type="text"
              className="input"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="输入你的昵称"
              maxLength={20}
            />
          </div>

          {/* Avatar */}
          <div className="settings-section">
            <h3>头像</h3>
            <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
              {AVATAR_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setDraftAvatar(emoji)}
                  style={{
                    width: 44,
                    height: 44,
                    fontSize: '1.4rem',
                    borderRadius: 'var(--border-radius-md)',
                    border:
                      draftAvatar === emoji
                        ? '2px solid var(--color-primary)'
                        : '2px solid var(--border-light)',
                    background:
                      draftAvatar === emoji ? 'var(--bg-garden)' : '#fff',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all var(--transition-fast)',
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Bio */}
          <div className="settings-section">
            <h3>个人简介</h3>
            <textarea
              className="input"
              value={draftBio}
              onChange={(e) => setDraftBio(e.target.value)}
              placeholder="写一句话介绍自己吧"
              maxLength={100}
              rows={3}
              style={{ minHeight: 72 }}
            />
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-lg)' }}>
            <button className="btn btn-primary" onClick={handleSave}>
              保存
            </button>
            <button className="btn" onClick={onClose}>
              取消
            </button>
            <div style={{ flex: 1 }} />
            <button className="btn btn-danger btn-sm" onClick={handleClearData}>
              清除所有数据
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
