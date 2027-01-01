<script setup lang="ts">
import { computed } from 'vue'
import type { IVideoChapter } from '@/utils/video-chapter'

const props = withDefaults(
  defineProps<{
    abstract?: string
    chapters: IVideoChapter[]
    currentTime?: number
  }>(),
  {
    abstract: '',
    currentTime: 0
  }
)

const emit = defineEmits<{
  close: []
  seek: [seconds: number]
}>()

const currentMs = computed(() => Math.max(0, Number(props.currentTime) || 0) * 1000)

const activeIndex = computed(() => {
  if (!props.chapters.length) return -1
  let index = 0
  for (let i = 0; i < props.chapters.length; i++) {
    if (props.chapters[i].startMs <= currentMs.value + 300) {
      index = i
    } else {
      break
    }
  }
  return index
})

const handleSelect = (chapter: IVideoChapter) => {
  emit('seek', Math.max(0, chapter.startMs / 1000))
}
</script>

<template>
  <div
    id="chapterVideoCard"
    class="chapter-video-card VnOQo6MN GtYMZedS LookModalFrameFast"
  >
    <div class="WP7MMDl1 aqA0by5b">
      <div class="vW0uEvei">
        <div class="IkqbNPwR">
          <div class="hqpyV2Ae">章节要点</div>
        </div>
        <svg
          width="36"
          height="36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          class="GMpBYXh8"
          viewBox="0 0 36 36"
          role="button"
          tabindex="0"
          aria-label="关闭章节要点"
          @click="emit('close')"
          @keydown.enter.prevent="emit('close')"
        >
          <path
            d="M22.133 23.776a1.342 1.342 0 1 0 1.898-1.898l-4.112-4.113 4.112-4.112a1.342 1.342 0 0 0-1.898-1.898l-4.112 4.112-4.113-4.112a1.342 1.342 0 1 0-1.898 1.898l4.113 4.112-4.113 4.113a1.342 1.342 0 0 0 1.898 1.898l4.113-4.113 4.112 4.113z"
            fill="currentColor"
          />
        </svg>
      </div>
      <div class="TnOGNqE_">
        <div v-if="props.abstract" class="C2IJlZK_">
          {{ props.abstract }}
        </div>
        <div class="nUBMGNO_">
          <div
            v-for="(chapter, index) in props.chapters"
            :key="`${chapter.startMs}-${index}`"
            class="dc_4S0XF"
            :class="{
              'is-active': activeIndex === index,
              'is-played': index < activeIndex
            }"
            role="button"
            tabindex="0"
            @click="handleSelect(chapter)"
            @keydown.enter.prevent="handleSelect(chapter)"
          >
            <div class="nLAfxDzk">
              <div class="kzjYbcAU">
                <svg
                  width="22"
                  height="22"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  class="xHOk0LTg"
                  viewBox="0 0 22 22"
                >
                  <path
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                    d="M7.113 4.279c-.31.016-.597.167-.786.414-.216.284-.216.803-.216 1.842v8.296c0 1.063 0 1.594.22 1.88.192.248.485.398.798.41.36.012.793-.297 1.657-.916l5.925-4.244c.66-.474.991-.71 1.105-1.002.1-.255.097-.538-.008-.791-.12-.289-.456-.518-1.127-.977L8.755 5.14c-.857-.587-1.286-.88-1.642-.861zm.831 2.527v7.746l5.534-3.963-5.534-3.783z"
                    fill="#fff"
                  />
                </svg>
              </div>
              <div class="n4QS2Hrc">{{ chapter.timeText }}</div>
              <div class="_MafKZXw">{{ chapter.title }}</div>
            </div>
            <div v-if="chapter.detail" class="PPzXDRoH">
              <p class="GuISHwws">{{ chapter.detail }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chapter-video-card {
  position: relative;
  z-index: 4;
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  width: 336px;
  height: 100%;
  min-height: 0;
  color: #fff;
  background: #252632;
  box-sizing: border-box;
  overflow: hidden;

  * {
    box-sizing: border-box;
  }
}

.WP7MMDl1 {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  height: 100%;
  background: #252632;
}

.vW0uEvei {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: 0 0 auto;
  height: 56px;
  padding: 10px 12px 4px 16px;
}

.IkqbNPwR {
  display: flex;
  align-items: center;
  min-width: 0;
}

.hqpyV2Ae {
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  line-height: 22px;
  white-space: nowrap;
}

.GMpBYXh8 {
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  padding: 8px;
  color: rgba(255, 255, 255, 0.75);
  cursor: pointer;
  outline: none;
  transition: color 0.15s ease;

  &:hover {
    color: #fff;
  }
}

.TnOGNqE_ {
  flex: 1;
  min-height: 0;
  padding: 4px 12px 20px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;

  &::-webkit-scrollbar {
    width: 4px;
  }

  &::-webkit-scrollbar-thumb {
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.18);
  }
}

.C2IJlZK_ {
  margin: 0 4px 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.78);
  font-size: 13px;
  line-height: 20px;
  word-break: break-word;
}

.nUBMGNO_ {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dc_4S0XF {
  padding: 9px 8px 10px;
  border-radius: 10px;
  cursor: pointer;
  outline: none;
  transition: background-color 0.15s ease;

  &:hover,
  &:focus-visible {
    background: rgba(255, 255, 255, 0.07);
  }

  &.is-active {
    background: rgba(255, 255, 255, 0.1);
  }

  &.is-played:not(.is-active) {
    opacity: 0.78;
  }
}

.nLAfxDzk {
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 24px;
}

.kzjYbcAU {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 22px;
  height: 22px;
  color: #fff;

  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
}

.n4QS2Hrc {
  flex: 0 0 auto;
  color: rgba(255, 255, 255, 0.62);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  line-height: 18px;
}

._MafKZXw {
  flex: 1;
  min-width: 0;
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.PPzXDRoH {
  margin-top: 4px;
  padding-left: 27px;
}

.GuISHwws {
  margin: 0;
  color: rgba(255, 255, 255, 0.66);
  font-size: 12px;
  line-height: 18px;
  word-break: break-word;
}

@media (min-width: 1440px) and (max-width: 2560px) {
  .chapter-video-card {
    width: 28.5714285714%;
  }
}

@media (min-width: 2560px) {
  .chapter-video-card {
    width: 656px;
  }
}
</style>
