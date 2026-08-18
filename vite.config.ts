import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

/**
 * Electron 兼容插件：构建后移除 index.html 里的 crossorigin 属性。
 * 因为 Electron 通过 file:// 加载时，带 crossorigin 的 module 脚本会被 CORS 拦截。
 */
function stripCrossorigin() {
  return {
    name: 'strip-crossorigin',
    enforce: 'post' as const,
    generateBundle(_options: unknown, bundle: Record<string, { type: string; fileName: string; source?: string | Uint8Array }>) {
      for (const key of Object.keys(bundle)) {
        const file = bundle[key]
        if (file.type === 'asset' && file.fileName.endsWith('.html') && typeof file.source === 'string') {
          file.source = file.source.replace(/ crossorigin/g, '')
        }
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), stripCrossorigin()],
  base: './',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
  },
})
