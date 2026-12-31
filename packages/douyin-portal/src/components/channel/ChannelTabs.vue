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
  gap: 24px;
  flex-wrap: nowrap;
  overflow-x: auto;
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
  padding: 0 0 12px;
  color: var(--color-text-t3);
  font-size: 15px;
  line-height: 22px;
  cursor: pointer;
  transition: color 0.18s ease;
  font-family: inherit;
}

.channel-tab:hover {
  color: var(--color-text-t1);
}

.channel-tab.active {
  color: var(--color-text-t1);
  font-weight: 600;
}

.channel-tab.active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 24px;
  height: 3px;
  border-radius: 2px;
  background: #fe2c55;
  transform: translateX(-50%);
}

.channel-tabs.small {
  gap: 20px;
}

.channel-tabs.small .channel-tab {
  font-size: 14px;
  padding-bottom: 8px;
}
</style>
