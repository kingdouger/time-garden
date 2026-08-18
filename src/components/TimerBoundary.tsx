/**
 * TimerBoundary — 番茄钟页面局部错误边界
 *
 * 番茄钟出错时只降级该页（显示"花园遇到小问题，重置本页"），
 * 不影响导航与其他页面。
 */
import React, { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class TimerBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[TimerBoundary] Render error:', error, info);
  }

  handleReset = () => {
    try {
      // Only clear timer data
      localStorage.removeItem('time-garden-timer');
    } catch (e) {
      console.warn('Failed to clear timer state:', e);
    }
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    const error = this.state.error;
    const message = error?.message || String(error);

    return (
      <div style={{
        padding: '40px 20px', textAlign: 'center',
        maxWidth: 480, margin: '0 auto',
      }}>
        <div style={{ fontSize: '3rem', marginBottom: '12px' }}>🌱</div>
        <h2 style={{
          color: '#4e4238', fontSize: '1.2rem', fontWeight: 700,
          margin: '0 0 8px',
        }}>
          时光花房遇到了一点小问题
        </h2>
        <p style={{
          color: '#7a6c5c', fontSize: '0.88rem', lineHeight: 1.6,
          margin: '0 0 16px',
        }}>
          番茄钟渲染出错了，可能是缓存数据异常。点击下方按钮重置番茄钟数据（不影响花园和其他数据）。
        </p>
        <pre style={{
          background: '#f7f1e8', border: '1px solid #eee3d4',
          borderRadius: 10, padding: '10px 12px', textAlign: 'left',
          fontSize: '11px', lineHeight: 1.5, color: '#a85a52',
          whiteSpace: 'pre-wrap', wordBreak: 'break-all',
          maxHeight: 120, overflow: 'auto', margin: '0 0 16px',
        }}>
          {message}
        </pre>
        <button
          onClick={this.handleReset}
          style={{
            background: '#7ba888', color: '#fff', border: 'none',
            borderRadius: 999, padding: '10px 24px',
            fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer',
          }}
        >
          🔄 重置番茄钟数据
        </button>
      </div>
    );
  }
}
