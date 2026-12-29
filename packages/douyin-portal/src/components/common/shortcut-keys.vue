<script setup lang="ts">
// 按键组合：一组内的多个键用 + 连接（如 Shift + F），多组之间用 / 分隔表示“或”
interface ShortcutItem {
  action: string
  keys: string[][]
}

const shortcuts: ShortcutItem[] = [
  { action: '赞', keys: [['Z'], ['双击空格']] },
  { action: '取消赞', keys: [['Z']] },
  { action: '评论', keys: [['X']] },
  { action: '开启/关闭弹幕', keys: [['B']] },
  { action: '收藏/取消收藏', keys: [['C']] },
  { action: '复制分享口令', keys: [['V']] },
  { action: '清屏', keys: [['J']] },
  { action: '自动连播', keys: [['K']] },
  { action: '不感兴趣', keys: [['R']] },
  { action: '进入作者主页', keys: [['F']] },
  { action: '关注/取消关注', keys: [['G']] },
  { action: '抖音搜索', keys: [['Shift', 'F']] },
  { action: '一键关闭当前页', keys: [['Shift', 'Q']] },
  { action: '上下翻页', keys: [['↑'], ['↓']] },
  { action: '快进快退', keys: [['←'], ['→']] },
  { action: '暂停', keys: [['空格']] },
  { action: '网页内全屏', keys: [['Y']] },
  { action: '全屏', keys: [['H']] },
  { action: '稍后再看', keys: [['L']] },
  { action: '小窗模式', keys: [['U']] },
  { action: '音量调整', keys: [['Shift', '+'], ['Shift', '-']] },
  { action: '呼出快捷键列表', keys: [['?']] },
  { action: '关闭快捷键列表', keys: [['ESC']] },
  { action: '相关推荐', keys: [['N']] }
]
</script>

<template>
  <div class="shortcut-keys">
    <div
      class="shortcut-key-item"
      v-for="(item, index) in shortcuts"
      :key="index"
    >
      <span class="action">{{ item.action }}</span>
      <span class="key-binding">
        <template v-for="(combo, ci) in item.keys" :key="ci">
          <span class="key-sep" v-if="ci > 0">/</span>
          <template v-for="(key, ki) in combo" :key="ki">
            <kbd class="key-cap">{{ key }}</kbd>
            <span class="key-plus" v-if="ki < combo.length - 1">+</span>
          </template>
        </template>
      </span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.shortcut-keys {
  flex: 1;
  width: 100%;
  height: 100%;
  padding: 8px 12px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: flex;
  flex-direction: column;
  gap: 2px;
  scrollbar-width: thin;
  scrollbar-color: var(--color-line-l3) transparent;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-thumb {
    background: var(--color-line-l3);
    border-radius: 3px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }
}

.shortcut-key-item {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 36px;
  padding: 0 12px;
  border-radius: 8px;
  transition: background-color 0.2s ease;

  &:hover {
    background: var(--color-secondary-default);
  }
}

.action {
  color: var(--color-text-t1);
  font-size: 14px;
  line-height: 22px;
}

.key-binding {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.key-cap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 7px;
  border-radius: 6px;
  background: var(--color-bg-b3);
  color: var(--color-text-t0);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  box-sizing: border-box;
  white-space: nowrap;
}

.key-plus,
.key-sep {
  color: var(--color-text-t3);
  font-size: 12px;
  line-height: 1;
  margin: 0 1px;
}
</style>