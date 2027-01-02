<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { Toast } from '@/components/ui/toast'
import {
  RECORDING_RESOLUTION_OPTIONS,
  deleteLiveRecording,
  downloadLiveRecording,
  formatRecordingDuration,
  formatRecordingSize,
  getRecordingResolutionLabel,
  liveRecordContext,
  liveRecordState,
  liveRecordings,
  loadLiveRecordings,
  pauseLiveRecording,
  resumeLiveRecording,
  startLiveRecording,
  stopLiveRecording,
  type LiveRecordingRecord
} from '@/utils/liveRecording'

const emit = defineEmits<{
  close: []
}>()

const playingId = ref('')
const objectUrls = reactive<Record<string, string>>({})

const isRecording = computed(() => liveRecordState.isRecording)
const elapsedText = computed(() =>
  formatRecordingDuration(liveRecordState.elapsedMs)
)
const hasVideo = computed(() => Boolean(liveRecordState.videoEl))
const selectedResolutionLabel = computed(() =>
  getRecordingResolutionLabel(liveRecordState.resolution)
)
const outputSizeText = computed(() =>
  liveRecordState.outputWidth > 0 && liveRecordState.outputHeight > 0
    ? `${liveRecordState.outputWidth}×${liveRecordState.outputHeight}`
    : ''
)

const handlePauseToggle = () => {
  if (!isRecording.value) return
  if (liveRecordState.isPaused) {
    resumeLiveRecording()
  } else {
    pauseLiveRecording()
  }
}

const getRecordUrl = (record: LiveRecordingRecord): string => {
  if (!objectUrls[record.id]) {
    objectUrls[record.id] = URL.createObjectURL(record.blob)
  }
  return objectUrls[record.id]
}

const togglePlay = (record: LiveRecordingRecord) => {
  if (playingId.value === record.id) {
    playingId.value = ''
    return
  }
  getRecordUrl(record)
  playingId.value = record.id
}

const handleToggleRecord = async () => {
  if (liveRecordState.isStarting) return
  if (isRecording.value) {
    await stopLiveRecording()
    return
  }
  try {
    await startLiveRecording()
  } catch (error: any) {
    Toast.error(error?.message || '开始录播失败，请稍后重试')
  }
}

const handleDownload = (record: LiveRecordingRecord) => {
  downloadLiveRecording(record)
}

const handleDelete = async (record: LiveRecordingRecord) => {
  if (!window.confirm('确定删除该录播吗？删除后无法恢复。')) return
  if (playingId.value === record.id) playingId.value = ''
  const url = objectUrls[record.id]
  if (url) {
    URL.revokeObjectURL(url)
    delete objectUrls[record.id]
  }
  await deleteLiveRecording(record.id)
  Toast.success('录播已删除')
}

const formatTime = (timestamp: number) =>
  new Date(timestamp).toLocaleString('zh-CN', { hour12: false })

onMounted(() => {
  void loadLiveRecordings()
})

onBeforeUnmount(() => {
  Object.values(objectUrls).forEach((url) => URL.revokeObjectURL(url))
})
</script>

<template>
  <div class="live-record-overlay" @click.self="emit('close')">
    <div class="live-record-panel" role="dialog" aria-label="直播录播">
      <header class="record-panel-header">
        <div class="record-panel-title">
          <span class="title-dot" :class="{ recording: isRecording }"></span>
          <span>录播与回放</span>
        </div>
        <button
          type="button"
          class="record-panel-close"
          aria-label="关闭"
          @click="emit('close')"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </button>
      </header>

      <section class="record-current-card">
        <div class="record-current-info">
          <div class="record-current-title">
            {{
              isRecording
                ? liveRecordState.isPaused
                  ? '录播已暂停'
                  : '正在录制当前直播'
                : '录制当前直播'
            }}
          </div>
          <div class="record-current-desc">
            {{
              isRecording
                ? `${liveRecordState.isPaused ? '已暂停' : '已录制'} ${elapsedText} · ${selectedResolutionLabel}${outputSizeText ? `（${outputSizeText}）` : ''}`
                : '可选择录制分辨率，录制完成后自动保存并支持回放、再次下载'
            }}
          </div>
          <div class="record-resolution" v-if="!isRecording">
            <span class="record-resolution-label">录制分辨率</span>
            <div class="record-resolution-options">
              <button
                v-for="opt in RECORDING_RESOLUTION_OPTIONS"
                :key="opt.value"
                type="button"
                class="resolution-option"
                :class="{ active: liveRecordState.resolution === opt.value }"
                :title="opt.desc"
                :disabled="liveRecordState.isStarting"
                @click="liveRecordState.resolution = opt.value"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>
          <div v-if="!isRecording && !hasVideo" class="record-current-warning">
            请等待直播画面加载完成后再开始录制
          </div>
        </div>
        <div class="record-control-group">
          <button
            v-if="isRecording"
            type="button"
            class="record-pause-btn"
            :class="{ paused: liveRecordState.isPaused }"
            @click="handlePauseToggle"
          >
            <span class="pause-icon" :class="{ play: liveRecordState.isPaused }"></span>
            <span>{{ liveRecordState.isPaused ? '继续' : '暂停' }}</span>
          </button>
          <button
            type="button"
            class="record-toggle-btn"
            :class="{ recording: isRecording }"
            :disabled="liveRecordState.isStarting"
            @click="handleToggleRecord"
          >
            <span class="btn-dot"></span>
            <span>
              {{
                liveRecordState.isStarting
                  ? '准备中...'
                  : isRecording
                    ? '停止并保存'
                    : '开始录播'
              }}
            </span>
          </button>
        </div>
      </section>

      <section class="record-history">
        <div class="record-history-title">我的录播</div>
        <div v-if="!liveRecordings.length" class="record-empty">
          还没有本地录播，录制结束后的视频会出现在这里，可随时回放或下载。
        </div>
        <div v-else class="record-list">
          <div
            v-for="record in liveRecordings"
            :key="record.id"
            class="record-item"
          >
            <div class="record-item-main">
              <div class="record-item-info">
                <div class="record-item-name" :title="record.name">
                  {{ record.name }}
                </div>
                <div class="record-item-meta">
                  {{ formatTime(record.createdAt) }} · {{ formatRecordingDuration(record.duration) }} · {{ formatRecordingSize(record.size) }}
                  <template v-if="record.resolutionLabel || (record.width && record.height)">
                    · {{ record.resolutionLabel || '' }}<template v-if="record.width && record.height">（{{ record.width }}×{{ record.height }}）</template>
                  </template>
                </div>
              </div>
              <div class="record-item-actions">
                <button
                  type="button"
                  class="record-action-btn primary"
                  @click="togglePlay(record)"
                >
                  {{ playingId === record.id ? '收起' : '回放' }}
                </button>
                <button
                  type="button"
                  class="record-action-btn"
                  @click="handleDownload(record)"
                >
                  下载
                </button>
                <button
                  type="button"
                  class="record-action-btn danger"
                  @click="handleDelete(record)"
                >
                  删除
                </button>
              </div>
            </div>
            <video
              v-if="playingId === record.id"
              class="record-player"
              :src="getRecordUrl(record)"
              controls
              autoplay
              playsinline
            ></video>
          </div>
        </div>
        <div class="record-history-note">
          录播与历史回放保存在当前浏览器本地，不会上传到服务器。
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped lang="scss">
.live-record-overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(0, 0, 0, 0.58);
  backdrop-filter: blur(6px);
}

.live-record-panel {
  width: min(520px, 100%);
  max-height: min(680px, calc(100vh - 48px));
  display: flex;
  flex-direction: column;
  padding: 20px;
  border-radius: 16px;
  background: #1c1d24;
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
  color: #fff;
}

.record-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.record-panel-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

.title-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #fe2c55;
}

.record-panel-close {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.78);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    background: rgba(255, 255, 255, 0.16);
    color: #fff;
  }
}

.record-current-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.06);
}

.record-current-info {
  min-width: 0;
  flex: 1;
}

.record-current-title {
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
}

.record-current-desc {
  margin-top: 4px;
  color: rgba(255, 255, 255, 0.58);
  font-size: 12px;
  line-height: 18px;
}

.record-current-warning {
  margin-top: 4px;
  color: #ffb44a;
  font-size: 12px;
  line-height: 18px;
}

.record-resolution {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.record-resolution-label {
  color: rgba(255, 255, 255, 0.58);
  font-size: 12px;
  line-height: 16px;
}

.record-resolution-options {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.resolution-option {
  height: 26px;
  padding: 0 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.78);
  font-size: 12px;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;

  &:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.12);
    color: #fff;
  }

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }

  &.active {
    border-color: #fe2c55;
    background: rgba(254, 44, 85, 0.18);
    color: #fff;
  }
}

.record-control-group {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}

.record-pause-btn {
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;

  &:hover {
    background: rgba(255, 255, 255, 0.22);
  }

  &.paused {
    background: rgba(254, 44, 85, 0.24);
  }

  .pause-icon {
    width: 9px;
    height: 10px;
    border-left: 3px solid currentColor;
    border-right: 3px solid currentColor;
    box-sizing: border-box;

    &.play {
      width: 0;
      height: 0;
      border-top: 5px solid transparent;
      border-bottom: 5px solid transparent;
      border-left: 8px solid currentColor;
      border-right: 0;
    }
  }
}

.record-toggle-btn {
  flex: 0 0 auto;
  height: 36px;
  padding: 0 14px;
  border: 0;
  border-radius: 8px;
  background: #fe2c55;
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: opacity 0.16s ease, background 0.16s ease;

  &:hover {
    opacity: 0.86;
  }

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }

  .btn-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #fff;
  }

  &.recording {
    background: rgba(255, 255, 255, 0.16);
  }
}

.record-history {
  margin-top: 18px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.record-history-title {
  margin-bottom: 10px;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
}

.record-empty {
  padding: 18px 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.5);
  font-size: 12px;
  line-height: 18px;
  text-align: center;
}

.record-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  max-height: 360px;
  padding-right: 2px;
}

.record-item {
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.05);
}

.record-item-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.record-item-info {
  min-width: 0;
  flex: 1;
}

.record-item-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  line-height: 18px;
}

.record-item-meta {
  margin-top: 3px;
  color: rgba(255, 255, 255, 0.45);
  font-size: 11px;
  line-height: 16px;
}

.record-item-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
}

.record-action-btn {
  height: 26px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.88);
  font-size: 12px;
  cursor: pointer;

  &:hover {
    background: rgba(255, 255, 255, 0.18);
  }

  &.primary {
    background: #fe2c55;
    color: #fff;
  }

  &.danger:hover {
    background: rgba(254, 44, 85, 0.24);
    color: #ff7c99;
  }
}

.record-player {
  display: block;
  width: 100%;
  max-height: 240px;
  margin-top: 10px;
  border-radius: 8px;
  background: #000;
}

.record-history-note {
  margin-top: 10px;
  color: rgba(255, 255, 255, 0.36);
  font-size: 11px;
  line-height: 16px;
}
</style>
