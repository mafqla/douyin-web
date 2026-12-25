/// <reference types="vite/client" />

// vite-plugin-svg-icons 注入的虚拟模块，用于全局注册 svg 雪碧图
declare module 'virtual:svg-icons-register' {
  const component: unknown
  export default component
}
