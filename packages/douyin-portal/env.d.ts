/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const component: DefineComponent<object, object, any>
  export default component
}

// vite-plugin-svg-icons 注入的虚拟模块，用于全局注册 svg 雪碧图
declare module 'virtual:svg-icons-register' {
  const component: unknown
  export default component
}
