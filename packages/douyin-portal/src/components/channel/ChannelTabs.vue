<script setup lang="ts">
export interface ChannelTabItem {
  label: string
  value: string | number
}

const props = withDefaults(
  defineProps<{
    tabs: ChannelTabItem[]
    modelValue: string | number
    size?: 'default' | 'small'
  }>(),
  { size: 'default' }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | number): void
  (e: 'change', value: string | number): void
}>()

const select = (value: string | number) => {
  if (value === props.modelValue) return
  emit('update:modelValue', value)
  emit('change', value)
}
</script>

<template>
  <div class="channel-tabs" :class="{ small: size === 'small' }">
    <button
      v-for="tab in tabs"
      :key="tab.value"
      type="button"
      class="channel-tab"
      :class="{ active: tab.value === modelValue }"
      @click="select(tab.value)"
    >
      <span>{{ tab.label }}</span>
    </button>
  </div>
</template>

<style scoped>
.channel-tabs {
  display: flex;
  align-items: center;
  gap: 32px;
  flex-wrap: nowrap;
  overflow-x: auto;
  padding-bottom: 12px;
  box-sizing: content-box;
  scrollbar-width: none;
}

.channel-tabs::-webkit-scrollbar {
  display: none;
}

.channel-tab {
  position: relative;
  flex: 0 0 auto;
  border: 0;
  background: transparent;
  padding: 0;
  height: 24px;
  color: var(--color-text-t2);
  font-family: 'PingFang SC', 'DFPKingGothicGB-Regular', sans-serif;
  font-size: 16px;
  font-weight: 400;
  line-height: 24px;
  cursor: pointer;
  transition: color 0.18s ease;
  white-space: nowrap;
}

.channel-tab:hover {
  color: var(--color-text-t1);
}

.channel-tab.active {
  color: var(--color-text-t1);
  font-family: 'PingFang SC', 'DFPKingGothicGB-Medium', sans-serif;
  font-weight: 600;
}

.channel-tab.active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 16px;
  height: 3px;
  border-radius: 0;
  background: #fe2c55;
  transform: translate(-50%, 9px);
}

.channel-tabs.small {
  gap: 24px;
}

.channel-tabs.small .channel-tab {
  height: 22px;
  font-size: 14px;
  line-height: 22px;
}

.channel-tabs.small .channel-tab.active::after {
  transform: translate(-50%, 7px);
}
</style>
