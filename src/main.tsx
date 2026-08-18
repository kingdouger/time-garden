import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import ErrorBoundary from './components/ErrorBoundary'
import './styles/main.css'

/**
 * React 挂载成功后隐藏 index.html 里的静态加载层，
 * 避免应用已经就绪时还残留"正在加载时间花园..."。
 */
function hideLoading() {
  const el = document.getElementById('loading')
  if (el) {
    el.style.display = 'none'
  }
}

/**
 * 兜底错误上报：ErrorBoundary 只捕获渲染/生命周期错误，
 * 事件回调里的报错（比如点击开始专注后抛出的异常）用这里兜住，
 * 在页面上显示出来，而不是静默失败。
 */
function mountErrorReporter() {
  const reportVisible = (title: string, message: string) => {
    const id = 'tg-error-toast'
    let el = document.getElementById(id) as HTMLDivElement | null
    if (!el) {
      el = document.createElement('div')
      el.id = id
      el.style.cssText =
        'position:fixed;left:12px;bottom:12px;right:12px;z-index:9999;' +
        'background:#fff;border:2px solid #ef887a;border-radius:12px;' +
        'padding:12px 16px;font:12px/1.6 system-ui,"Microsoft YaHei",sans-serif;' +
        'color:#4e4238;box-shadow:0 4px 16px rgba(0,0,0,.15);' +
        'white-space:pre-wrap;word-break:break-all;max-height:40vh;overflow:auto;' +
        'pointer-events:auto'
      document.body.appendChild(el)
    }
    const prev = el.textContent ? el.textContent + '\n\n' : ''
    el.textContent =
      prev + `[${title}] ${message}\n（打开 DevTools → Console 查看更多堆栈）`
  }

  window.addEventListener('error', (e) => {
    console.error('[TimeGarden] uncaught error:', e.message, e.error)
    reportVisible('运行时错误', e.error?.message || e.message)
  })

  window.addEventListener('unhandledrejection', (e) => {
    console.error('[TimeGarden] unhandled rejection:', e.reason)
    reportVisible('异步错误', String(e.reason?.message || e.reason))
  })
}

mountErrorReporter()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)

hideLoading()
