<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'

export interface FooterMenuItem {
  key?: string
  text: string
  url?: string
  subMenu?: FooterMenuItem[]
}

defineProps<{
  items: FooterMenuItem[]
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'mouseenter'): void
  (e: 'mouseleave'): void
}>()

const activeSubmenu = ref<string | null>(null)
let timer: ReturnType<typeof setTimeout> | null = null

const openSubmenu = (key?: string) => {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  activeSubmenu.value = key || null
}
const delayCloseSubmenu = () => {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    activeSubmenu.value = null
    timer = null
  }, 120)
}

const openLink = (url?: string) => {
  if (url) window.open(url, '_blank', 'noopener')
  emit('close')
}

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})
</script>

<template>
  <Teleport to="body">
    <div
      class="coopPanel footer-dropdown-panel"
      @mouseenter="emit('mouseenter')"
      @mouseleave="emit('mouseleave')"
    >
      <div
        v-for="item in items"
        :key="item.key || item.text"
        class="yK8mjWlq skLZFnhW"
        @mouseenter="item.subMenu ? openSubmenu(item.key) : openSubmenu()"
        @mouseleave="delayCloseSubmenu"
      >
        <!-- 带二级菜单 -->
        <template v-if="item.subMenu">
          <a
            class="RZuwF26I PDdIhG_m ALink-a"
            :class="{ x5kuulEz: activeSubmenu === item.key }"
            @click.prevent="openSubmenu(item.key)"
          >
            <div class="e3eHvPaX">
              <span>{{ item.text }}</span>
            </div>
            <svg
              width="12"
              height="12"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
            >
              <path
                fill-rule="evenodd"
                clip-rule="evenodd"
                d="M6.383 22.761a1.01 1.01 0 0 1-.136-1.453l8.283-9.628-8.26-8.962a1.009 1.009 0 0 1 .086-1.456 1.089 1.089 0 0 1 1.503.082l8.87 9.625c.352.382.362.955.024 1.347L7.883 22.63a1.088 1.088 0 0 1-1.5.132z"
                fill="#2F3035"
              />
            </svg>
          </a>
          <div
            class="AizOe7Qc ASNnyl5Q"
            :class="{ AV2Fzvx4: activeSubmenu === item.key }"
            style="top: -12px"
            @mouseenter="openSubmenu(item.key)"
            @mouseleave="delayCloseSubmenu"
          >
            <div class="RTbsUGJw">
              <div
                v-for="child in item.subMenu"
                :key="child.key || child.text"
                class="yK8mjWlq skLZFnhW"
              >
                <a
                  class="RZuwF26I PDdIhG_m ALink-a"
                  @click.prevent="openLink(child.url)"
                >
                  <div class="e3eHvPaX">
                    <span>{{ child.text }}</span>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </template>

        <!-- 普通链接 -->
        <a
          v-else
          class="RZuwF26I PDdIhG_m ALink-a"
          @click.prevent="openLink(item.url)"
        >
          <div class="e3eHvPaX">
            <span>{{ item.text }}</span>
          </div>
        </a>
      </div>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped>
.coopPanel {
  z-index: 999;
  user-select: none;
  background: var(--color-bg-b1-white);
  color: var(--color-text-t3);
  border-radius: 12px;
  padding: 12px 0;
  font-family:
    PingFang SC,
    DFPKingGothicGB-Regular,
    sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  position: fixed;
  left: 8px;
  box-shadow: 0 0 24px rgba(0, 0, 0, 0.1);
}
.footer-dropdown-panel {
  bottom: 54px;
  width: 204px;
  box-sizing: border-box;
}
.coopPanel :deep(.skLZFnhW:not(:last-child)) {
  height: 41px;
}
.coopPanel :deep(.PDdIhG_m) {
  height: 39px;
  width: 180px;
  cursor: pointer;
  color: var(--color-text-t3);
  border-radius: 10px;
  justify-content: space-between;
  align-items: center;
  margin: 0 12px;
  padding: 9px 6px 9px 8px;
  display: flex;
  box-sizing: border-box;
  text-decoration: none;
}
.coopPanel :deep(.PDdIhG_m > svg path) {
  fill: var(--color-text-t3);
}
.coopPanel :deep(.PDdIhG_m.x5kuulEz),
.coopPanel :deep(.PDdIhG_m:hover) {
  color: var(--color-text-t0);
  background: var(--color-fill-hover);
  transition: background 0.2s ease-in;
}
.coopPanel :deep(.PDdIhG_m.x5kuulEz > svg path),
.coopPanel :deep(.PDdIhG_m:hover > svg path) {
  fill: var(--color-text-t0);
  opacity: 1;
}
.coopPanel :deep(.e3eHvPaX) {
  align-items: center;
  gap: 4px;
  display: flex;
}
.coopPanel :deep(.AizOe7Qc) {
  visibility: hidden;
  position: absolute;
  top: -12px;
  left: calc(100% + 4px);
}
.coopPanel :deep(.AizOe7Qc .RTbsUGJw) {
  width: 204px;
  box-sizing: border-box;
}
.coopPanel :deep(.AV2Fzvx4) {
  visibility: visible;
}
.coopPanel :deep(.RTbsUGJw) {
  background: var(--color-bg-b1-white);
  color: var(--color-text-t3);
  border-radius: 12px;
  padding: 12px 0;
  position: relative;
  box-shadow: 0 0 24px rgba(0, 0, 0, 0.1);
}
.coopPanel :deep(.RTbsUGJw:before) {
  content: '';
  width: 6px;
  height: 100%;
  opacity: 0;
  position: absolute;
  top: 0;
  left: -6px;
}
.coopPanel :deep(.yK8mjWlq) {
  position: relative;
}
</style>