import pluginVue from 'eslint-plugin-vue'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'
import autoImport from './.eslintrc-auto-import.json' with { type: 'json' }

const isProd = process.env.NODE_ENV === 'production'

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{js,mjs,cjs,ts,mts,cts,tsx,vue}']
  },
  {
    name: 'app/files-to-ignore',
    ignores: ['**/dist/**', '**/dist-ssr/**', '**/coverage/**']
  },
  // Vue 必要规则
  pluginVue.configs['flat/essential'],
  // eslint:recommended + @typescript-eslint/recommended
  vueTsConfigs.recommended,
  // 关闭所有与 Prettier 冲突的格式化规则
  skipFormatting,
  {
    name: 'app/auto-import-globals',
    languageOptions: {
      globals: autoImport.globals
    }
  },
  {
    name: 'app/custom-rules',
    rules: {
      'no-console': isProd ? 'warn' : 'off',
      'no-debugger': isProd ? 'warn' : 'off',
      'space-before-function-paren': 'off',
      // 关闭组件命名规则
      'vue/multi-word-component-names': 'off',
      // 关闭 any 警告
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off'
    }
  }
)
