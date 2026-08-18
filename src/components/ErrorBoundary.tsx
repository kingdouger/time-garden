import React, { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

/**
 * 顶层错误边界：
 * 1. 捕获组件渲染 / 生命周期内的未捕获异常，避免 React 18 整树卸载导致
 *    "卡在加载页" 的白屏问题。
 * 2. 把真实错误信息展示在页面上，方便定位（而不是静默回退到 loading 层）。
 * 3. 提供"重置数据并刷新"按钮：清空 time-garden-* 的本地缓存后重新加载。
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[TimeGarden] Render error:', error, info)
  }

  handleReset = () => {
    try {
      const keys: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (k && k.startsWith('time-garden-')) keys.push(k)
      }
      keys.forEach((k) => localStorage.removeItem(k))
    } catch (e) {
      console.warn('Failed to clear state:', e)
    }
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) return this.props.children

    const error = this.state.error
    const message = error?.message || String(error)
    const stack = error?.stack || ''

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 20px',
          background: '#fdf6ec',
          fontFamily:
            '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: 560,
            width: '100%',
            background: '#fff',
            border: '1px solid #e8ddd0',
            borderRadius: 20,
            padding: '36px 32px',
            boxShadow: '0 8px 32px rgba(180,160,130,.14)',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '3rem', marginBottom: 12 }}>🌱</div>
          <h2
            style={{
              margin: '0 0 8px',
              color: '#4e4238',
              fontSize: '1.3rem',
              fontWeight: 700,
            }}
          >
            时间花园遇到了一点小问题
          </h2>
          <p style={{ color: '#7a6c5c', fontSize: '0.92rem', lineHeight: 1.7, margin: '0 auto 20px', maxWidth: 440 }}>
            页面渲染出错了。可能是本地缓存数据异常导致，请先点下面的按钮重置；如果问题还在，把下方错误信息发给开发者。
          </p>

          <pre
            style={{
              background: '#f7f1e8',
              border: '1px solid #eee3d4',
              borderRadius: 10,
              padding: '12px 14px',
              textAlign: 'left',
              fontSize: '12px',
              lineHeight: 1.6,
              color: '#a85a52',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
              maxHeight: 200,
              overflow: 'auto',
              margin: '0 0 20px',
            }}
          >
            {message}
            {stack ? '\n\n' + stack : ''}
          </pre>

          <button
            onClick={this.handleReset}
            style={{
              background: '#7ba888',
              color: '#fff',
              border: 'none',
              borderRadius: 999,
              padding: '12px 28px',
              fontSize: '0.95rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            🧹 重置数据并刷新
          </button>
        </div>
      </div>
    )
  }
}
