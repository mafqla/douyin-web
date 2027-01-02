<script setup lang="ts">
import { computed } from 'vue'
import {
  clearFinishedDownloadTasks,
  downloadTasks,
  formatDownloadBytes,
  removeDownloadTask,
  type DownloadTask
} from '@/utils/downloadCenter'

const hasTasks = computed(() => downloadTasks.length > 0)
const hasFinished = computed(() =>
  downloadTasks.some((task) => task.status !== 'downloading')
)

const getStatusText = (task: DownloadTask) => {
  if (task.status === 'downloading') {
    if (task.itemTotal > 0) {
      const parts = [`第 ${task.itemDone}/${task.itemTotal} 个`]
      if (task.currentName) parts.push(task.currentName)
      if (task.retrying) {
        parts.push(task.message || '下载中断，正在重新连接...')
      } else if (task.total > 0) {
        parts.push(
          `${formatDownloadBytes(task.loaded)} / ${formatDownloadBytes(task.total)}`
        )
      } else if (task.loaded > 0) {
        parts.push(`已下载 ${formatDownloadBytes(task.loaded)}`)
      }
      return parts.join(' · ')
    }
    if (task.retrying) {
      return task.message || '下载中断，正在重新连接...'
    }
    if (task.percent !== null) {
      return `${task.percent}%${
        task.total > 0
          ? ` · ${formatDownloadBytes(task.loaded)} / ${formatDownloadBytes(task.total)}`
          : ''
      }`
    }
    return task.loaded > 0
      ? `已下载 ${formatDownloadBytes(task.loaded)}`
      : task.message
  }
  return task.message
}

const getStatusIcon = (task: DownloadTask) => {
  if (task.status === 'done') return '✓'
  if (task.status === 'skipped') return '↷'
  if (task.status === 'error') return '!'
  return ''
}
</script>

<template>
  <Teleport to="body">
    <div v-if="hasTasks" class="download-progress-panel" aria-live="polite">
      <div class="panel-header">
        <span class="panel-title">下载任务</span>
        <button
          v-if="hasFinished"
          type="button"
          class="panel-clear"
          @click="clearFinishedDownloadTasks"
        >
          清除已完成
        </button>
      </div>

      <div
        v-for="task in downloadTasks"
        :key="task.id"
        class="download-task"
        :class="task.status"
      >
        <div class="task-top">
          <span class="task-status-icon" v-if="getStatusIcon(task)">
            {{ getStatusIcon(task) }}
          </span>
          <span class="task-name" :title="task.name">{{ task.name }}</span>
          <button
            v-if="task.status !== 'downloading'"
            type="button"
            class="task-close"
            aria-label="关闭下载提示"
            @click="removeDownloadTask(task.id)"
          >
            ×
          </button>
        </div>

        <div v-if="task.status === 'downloading'" class="task-progress">
          <div
            class="task-progress-bar"
            :class="{ indeterminate: task.percent === null }"
            :style="{
              width: task.percent === null ? '100%' : `${task.percent}%`
            }"
          ></div>
        </div>

        <div class="task-meta">{{ getStatusText(task) }}</div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped lang="scss">
.download-progress-panel {
  position: fixed;
  top: 76px;
  right: 16px;
  z-index: 3000;
  width: 320px;
  max-width: calc(100vw - 24px);
  padding: 12px;
  border-radius: 12px;
  background: var(--color-bg-b1);
  color: var(--color-text-t1);
  border: 1px solid var(--color-line-l3);
  box-shadow: var(--shadow-2);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.panel-title {
  color: var(--color-text-t0);
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
}

.panel-clear {
  border: 0;
  background: transparent;
  color: var(--color-text-t3);
  font-size: 12px;
  cursor: pointer;
  padding: 0;

  &:hover {
    color: var(--color-text-t0);
  }
}

.download-task {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--color-fill-hover-alpha10);

  & + .download-task {
    margin-top: 8px;
  }

  &.done,
  &.skipped {
    .task-status-icon {
      background: #22c55e;
    }
  }

  &.skipped {
    .task-status-icon {
      background: #f59e0b;
    }
  }

  &.error {
    .task-status-icon {
      background: #fe2c55;
    }

    .task-meta {
      color: #fe2c55;
    }
  }
}

.task-top {
  display: flex;
  align-items: center;
  gap: 6px;
}

.task-status-icon {
  flex: 0 0 16px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fe2c55;
  color: #fff;
  font-size: 11px;
  line-height: 16px;
  text-align: center;
}

.task-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-text-t0);
  font-size: 12px;
  line-height: 18px;
}

.task-close {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-t3);
  font-size: 15px;
  line-height: 18px;
  cursor: pointer;

  &:hover {
    background: var(--color-fill-hover-alpha10);
    color: var(--color-text-t0);
  }
}

.task-progress {
  margin-top: 7px;
  width: 100%;
  height: 4px;
  border-radius: 2px;
  background: var(--color-line-l3);
  overflow: hidden;
}

.task-progress-bar {
  height: 100%;
  border-radius: 2px;
  background: #fe2c55;
  transition: width 0.2s ease;

  &.indeterminate {
    background: linear-gradient(
      90deg,
      rgba(254, 44, 85, 0.25) 0%,
      #fe2c55 50%,
      rgba(254, 44, 85, 0.25) 100%
    );
    background-size: 200% 100%;
    animation: download-indeterminate 1.2s linear infinite;
  }
}

.task-meta {
  margin-top: 6px;
  color: var(--color-text-t3);
  font-size: 11px;
  line-height: 16px;
}

@keyframes download-indeterminate {
  from {
    background-position: 200% 0;
  }
  to {
    background-position: -200% 0;
  }
}
</style>
