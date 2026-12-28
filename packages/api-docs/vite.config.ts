import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'url'
import { apiEditorPlugin } from './server/api-editor.ts'

const srcDir = fileURLToPath(new URL('./src', import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss(), apiEditorPlugin()],
  resolve: {
    alias: {
      '@': srcDir
    }
  },
  server: {
    // 开发服务器端口
    port: 3002,
    // 端口被占用时自动尝试下一个可用端口
    strictPort: false,
    // 自动打开浏览器
    open: true,
    // 主机地址，允许局域网访问
    host: true,
    // 热更新配置
    hmr: {
      overlay: true
    },
    // 代理配置（如需跨域请求 API）
    proxy: {
      '/api': {
        target: 'http://localhost:3010',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '')
      }
    }
  },
  preview: {
    // 预览服务器端口
    port: 5180,
    // 自动打开浏览器
    open: true,
    // 允许局域网访问
    host: true
  },
  build: {
    // 输出目录
    outDir: 'dist',
    // 生产环境不生成 sourcemap
    sourcemap: false,
    // chunk 大小警告限制 (kB)
    chunkSizeWarningLimit: 500,
    // Vite 8 基于 Rolldown，使用 rolldown 的 codeSplitting.groups 做厂商分包
    rolldownOptions: {
      output: {
        // 静态资源文件名格式
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js',
        assetFileNames: 'assets/[ext]/[name]-[hash].[ext]',
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler|react-router)/ },
            { name: 'vendor-radix', test: /node_modules[\\/]@radix-ui/ },
            { name: 'vendor-utils', test: /node_modules[\\/](clsx|tailwind-merge|class-variance-authority)/ }
          ]
        }
      }
    }
  },
  // 优化依赖预构建
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      '@radix-ui/react-accordion',
      '@radix-ui/react-tabs',
      '@radix-ui/react-scroll-area'
    ]
  }
})
