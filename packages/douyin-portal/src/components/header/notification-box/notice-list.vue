<script setup lang="ts">
import { computed, ref } from 'vue'

interface NoticeGroupOption {
  label: string
  value: number
}

const props = defineProps<{
  /** 当前选中的通知分组 */
  modelValue?: number
  /** 各分组未读数：group -> count */
  counts?: Record<number, number>
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: number): void
  (e: 'change', value: number): void
}>()

const options: NoticeGroupOption[] = [
  { label: '全部消息', value: 960 },
  { label: '推荐', value: 961 },
  { label: '粉丝', value: 401 },
  { label: '@我的', value: 601 },
  { label: '评论', value: 2 },
  { label: '赞', value: 3 },
  { label: '弹幕', value: 520 }
]

const isDropdownOpen = ref(false)

const currentValue = computed(() => Number(props.modelValue ?? 960))
const selectedOption = computed(
  () => options.find((item) => item.value === currentValue.value)?.label ?? '全部消息'
)

const optionCount = (group: number) => Number(props.counts?.[group]) || 0

const toggleDropdown = () => {
  isDropdownOpen.value = !isDropdownOpen.value
}

const selectOption = (option: NoticeGroupOption) => {
  isDropdownOpen.value = false
  if (option.value === currentValue.value) return
  emit('update:modelValue', option.value)
  emit('change', option.value)
}
</script>

<template>
  <div class="notice-type-list">
    <div class="cur-filter" @click.stop="toggleDropdown">
      {{ selectedOption }}
      <div class="select-icon">
        <svg
          width="10"
          height="6"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          class=""
          viewBox="0 0 10 6"
        >
          <path
            fill-rule="evenodd"
            clip-rule="evenodd"
            d="M1.102.72a.75.75 0 011.06 0l2.83 2.828L7.82.72a.75.75 0 011.06 1.06L5.522 5.14a.75.75 0 01-1.061 0L1.102 1.78a.75.75 0 010-1.06z"
            fill="currentColor"
            fill-opacity="0.7"
          ></path>
        </svg>
      </div>
    </div>
    <div
      class="select-dropdown"
      v-if="isDropdownOpen"
      :class="{ open: isDropdownOpen }"
      @click.stop
    >
      <div
        class="select-option"
        v-for="option in options"
        :key="option.value"
        :class="{ active: option.value === currentValue }"
        @click="selectOption(option)"
      >
        <span>{{ option.label }}</span>
        <span
          v-if="optionCount(option.value) > 0"
          class="option-count"
        >
          {{ optionCount(option.value) > 99 ? '99+' : optionCount(option.value) }}
        </span>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.notice-type-list {
  position: relative;

  .cur-filter {
    // color: rgba(22, 24, 35, 0.6);
    color: var(--color-text-t3);
    cursor: pointer;
    display: flex;
    flex-shrink: 0;
    font-size: 14px;
    font-weight: 500;

    .select-icon {
      align-items: center;
      display: flex;
      margin-left: 6px;
    }
  }
  .select-dropdown {
    animation: slideInList;
    animation-duration: 0.4s;
    animation-fill-mode: forwards;
    animation-timing-function: cubic-bezier(0.34, 0.69, 0.1, 1);
    background: var(--color-bg-b1);
    border-radius: 4px;
    box-shadow: var(--shadow-1, 0 4px 16px rgba(0, 0, 0, 0.12));
    padding: 12px 0;
    position: absolute;
    top: 36px;
    width: 140px;
    right: -14px;
    z-index: 10;

    .select-option {
      align-items: center;
      cursor: pointer;
      display: flex;
      font-size: 14px;
      justify-content: space-between;
      padding: 12px 24px;

      &.active {
        color: var(--color-text-t1);
        font-weight: 500;
      }

      &:hover {
        background: var(--color-bg-b2);
      }

      .option-count {
        background: #fe2c55;
        border-radius: 9px;
        color: #fff;
        font-size: 10px;
        font-weight: 500;
        line-height: 14px;
        min-width: 16px;
        padding: 2px 5px;
        text-align: center;
      }
    }
  }
}

@keyframes slideInList {
  0% {
    transform: translateY(-80px);
  }
  100% {
    transform: translateY(0);
  }
}
</style>