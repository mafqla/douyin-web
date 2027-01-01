<script setup lang="ts">
import { ref } from 'vue'
import type {
  SearchLayout,
  SearchTab
} from '@/api/types/request-params/searchParams'

export type SearchFilterState = {
  sort_type: 0 | 1 | 3
  public_time: 0 | 1 | 7 | 180
  filter_duration: '' | '0-1' | '1-5' | '5-10000'
  search_range: '0' | '3' | '1' | '2'
  content_type: '0' | '1' | '2'
}

const props = defineProps<{
  tab: SearchTab
  layout: SearchLayout
  filter: SearchFilterState
}>()

const emit = defineEmits<{
  (e: 'update:tab', tab: SearchTab): void
  (e: 'update:layout', layout: SearchLayout): void
  (e: 'update:filter', filter: SearchFilterState): void
}>()

const tabs: { key: SearchTab; label: string }[] = [
  { key: 'general', label: '综合' },
  { key: 'video', label: '视频' },
  { key: 'user', label: '用户' },
  { key: 'live', label: '直播' }
]

const filterGroups: {
  key: keyof SearchFilterState
  title: string
  options: { label: string; value: string | number }[]
}[] = [
  {
    key: 'sort_type',
    title: '排序依据',
    options: [
      { label: '综合排序', value: 0 },
      { label: '最新发布', value: 1 },
      { label: '最多点赞', value: 3 }
    ]
  },
  {
    key: 'public_time',
    title: '发布时间',
    options: [
      { label: '不限', value: 0 },
      { label: '一天内', value: 1 },
      { label: '一周内', value: 7 },
      { label: '半年内', value: 180 }
    ]
  },
  {
    key: 'filter_duration',
    title: '视频时长',
    options: [
      { label: '不限', value: '' },
      { label: '1分钟以下', value: '0-1' },
      { label: '1-5分钟', value: '1-5' },
      { label: '5分钟以上', value: '5-10000' }
    ]
  },
  {
    key: 'search_range',
    title: '搜索范围',
    options: [
      { label: '不限', value: '0' },
      { label: '关注的人', value: '3' },
      { label: '最近看过', value: '1' },
      { label: '还未看过', value: '2' }
    ]
  },
  {
    key: 'content_type',
    title: '内容形式',
    options: [
      { label: '不限', value: '0' },
      { label: '视频', value: '1' },
      { label: '图文', value: '2' }
    ]
  }
]

const filterOpen = ref(false)

const selectFilter = (key: keyof SearchFilterState, value: string | number) => {
  emit('update:filter', {
    ...props.filter,
    [key]: value
  } as SearchFilterState)
}
</script>

<template>
  <div class="search-center-tabs">
    <div class="search-center-tabs-content">
      <template v-for="(item, index) in tabs" :key="item.key">
        <span
          class="tabs-item"
          :class="{ active: props.tab === item.key }"
          @click="emit('update:tab', item.key)"
          >{{ item.label }}</span
        >
        <span v-if="index < tabs.length - 1" class="tabs-separator"></span>
      </template>

      <div
        class="layout-switch-item layout-multi"
        :class="{ active: props.layout === 'multi' }"
        @click="emit('update:layout', 'multi')"
      >
        <svg-icon icon="multi-column" class="column-icon" />
        <div class="m-2">多列</div>
      </div>
      <div
        class="layout-switch-item layout-single"
        :class="{ active: props.layout === 'single' }"
        @click="emit('update:layout', 'single')"
      >
        <svg-icon icon="single-column" class="column-icon" />
        <div class="m-2">单列</div>
      </div>

      <div
        class="filter-dropdown"
        tabindex="0"
        @mouseenter="filterOpen = true"
        @mouseleave="filterOpen = false"
      >
        <span class="dropdown-text" :class="{ active: filterOpen }">
          筛选
          <svg
            width="12"
            height="12"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            class="arrow"
            :class="{ open: filterOpen }"
          >
            <path
              fill-rule="evenodd"
              clip-rule="evenodd"
              d="M9.898 8.28a.75.75 0 01-1.06 0l-2.83-2.828L3.18 8.28a.75.75 0 01-1.06-1.06l3.358-3.36a.75.75 0 011.061 0l3.359 3.36a.75.75 0 010 1.06z"
              fill="currentColor"
            />
          </svg>
        </span>
        <transition name="filter-fade">
          <div v-show="filterOpen" class="filter-panel">
            <div v-for="group in filterGroups" :key="group.key" class="filter-row">
              <div class="filter-row-title">{{ group.title }}</div>
              <div class="filter-row-options">
                <span
                  v-for="option in group.options"
                  :key="String(option.value)"
                  class="filter-option"
                  :class="{
                    selected: String(props.filter[group.key]) === String(option.value)
                  }"
                  @click="selectFilter(group.key, option.value)"
                  >{{ option.label }}</span
                >
              </div>
            </div>
          </div>
        </transition>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.search-center-tabs {
  margin-bottom: 10px;
  position: relative;
  width: 100%;
  margin-top: 10px;

  .search-center-tabs-content {
    align-items: center;
    display: flex;
    flex-direction: row;
    height: 26px;

    .tabs-item {
      color: var(--color-text-t2);
      cursor: pointer;
      font-size: 18px;
      font-weight: 400;
      line-height: 26px;
      vertical-align: middle;
      white-space: nowrap;

      &:hover,
      &.active {
        color: var(--color-primary);
      }
    }

    .tabs-separator {
      height: 12px;
      width: 1px;
      margin: 0 12px;
      background-color: var(--color-line-l3);
      flex-shrink: 0;
    }
  }
}

.layout-switch-item {
  color: var(--color-text-3);
  font-weight: 500;
  background-color: var(--color-fill-tag-grey);
  border-radius: 42px;
  cursor: pointer;
  flex-shrink: 0;
  font-size: 13px;
  line-height: 21px;
  padding: 6px 12px 6px 10px;
  display: flex;
  align-items: center;
  justify-content: center;

  .m-2 {
    margin-left: 2px;
  }

  .column-icon {
    width: 20px;
    height: 20px;
    color: var(--color-text-3);
  }

  &:hover,
  &.active {
    color: var(--color-text-0-hover);
    font-weight: 500;

    .column-icon {
      color: var(--color-text-0-hover);
    }
  }
}

.layout-multi {
  margin-left: auto;
}

.layout-single {
  margin-left: 8px;
}

@media (max-width: 1240px) {
  .layout-multi {
    margin-left: unset;
  }
}

.filter-dropdown {
  flex-shrink: 0;
  margin-left: 22px;
  position: relative;

  .dropdown-text {
    align-items: center;
    color: var(--color-text-t3);
    cursor: pointer;
    display: flex;
    font-size: 18px;
    font-weight: 400;
    line-height: 26px;
    position: relative;
    user-select: none;

    &:hover,
    &.active {
      color: var(--color-text-0-hover);
    }

    .arrow {
      margin-left: 6px;
      position: relative;
      top: -1px;
      transform: rotate(180deg);
      transition: transform 0.2s;
      color: var(--color-text-t3);

      &.open {
        transform: rotate(0deg);
      }
    }
  }

  .filter-panel {
    position: absolute;
    top: 34px;
    right: 0;
    z-index: 400;
    min-width: 404px;
    padding: 20px 24px 8px;
    background-color: var(--color-bg-b1-white);
    border-radius: 12px;
    box-shadow: var(--shadow-1);
    border: 1px solid var(--color-line-l3);

    &::before {
      content: '';
      position: absolute;
      top: -14px;
      left: 0;
      right: 0;
      height: 14px;
    }

    .filter-row {
      margin-bottom: 16px;

      .filter-row-title {
        color: var(--color-text-t3);
        font-size: 13px;
        line-height: 20px;
        margin-bottom: 8px;
      }

      .filter-row-options {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;

        .filter-option {
          align-items: center;
          border-radius: 6px;
          color: var(--color-text-t2);
          cursor: pointer;
          display: inline-flex;
          font-size: 14px;
          height: 30px;
          justify-content: center;
          line-height: 30px;
          padding: 0 12px;
          white-space: nowrap;
          transition: background-color 0.15s, color 0.15s;

          &:hover {
            background-color: var(--color-fill-hover);
            color: var(--color-text-t1);
          }

          &.selected {
            background-color: var(--color-fill-hover);
            color: var(--color-text-t1);
            font-weight: 500;
          }
        }
      }
    }
  }
}

.filter-fade-enter-active,
.filter-fade-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.filter-fade-enter-from,
.filter-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>