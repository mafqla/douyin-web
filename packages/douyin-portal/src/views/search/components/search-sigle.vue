<script setup lang="ts">
import SearchBaike from './search-baike.vue'
import SearchHotspot from './search-hotspot.vue'
import searchSideCard from './search-side-card.vue'
import formatTime from '@/utils/date-format'
import dyAvatar from '@/components/common/dy-avatar.vue'
import type { DataSearch } from '@/api/tyeps/request_response/searchResponse'
import type { PropType } from 'vue'

const { searchResult } = defineProps({
  searchResult: {
    type: Array as PropType<DataSearch[]>,
    required: true
  }
})
const videoRefs = ref<HTMLElement[]>([])
// 当前在可视区域的索引
const currentIndex = ref(0)
const observedElements = new Set<HTMLElement>()
const intersectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const index = videoRefs.value.indexOf(entry.target as HTMLElement)
        if (index !== -1) currentIndex.value = index
      }
    })
  },
  {
    root: null,
    rootMargin: '0px',
    threshold: 1
  }
)

const isActiveIndex = (index: number) => index === currentIndex.value

// 监听 videoRefs 数组变化：只观察新增节点，取消观察已移除节点，避免重复观察和泄漏
watchEffect(() => {
  const current = new Set(videoRefs.value.filter(Boolean))
  observedElements.forEach((el) => {
    if (!current.has(el)) {
      intersectionObserver.unobserve(el)
      observedElements.delete(el)
    }
  })
  current.forEach((el) => {
    if (!observedElements.has(el)) {
      intersectionObserver.observe(el)
      observedElements.add(el)
    }
  })
})

onBeforeUnmount(() => {
  intersectionObserver.disconnect()
  observedElements.clear()
})
</script>
<template>
  <ul class="scroll-list">
    <li
      class="scroll-item"
      v-for="({ aweme_info, sub_card_list }, index) in searchResult"
      :key="
        aweme_info?.aweme_id ??
        sub_card_list?.[0]?.card_info.attached_info.aweme_list[0].aweme_id
      "
    >
      <div class="search-result-card">
        <template v-if="aweme_info">
          <div class="search-result-head">
            <a
              :href="`/user/${
                aweme_info?.author?.sec_uid ||
                sub_card_list?.[0]?.card_info.attached_info.aweme_list[0]
                  ?.author.sec_uid
              }`"
              target="_blank"
              rel="noreferrer"
            >
              <dy-avatar
                :src="
                  aweme_info?.author?.avatar_thumb?.url_list?.[0] ||
                  sub_card_list?.[0]?.card_info.attached_info.aweme_list[0]
                    ?.author.avatar_thumb.url_list[0] ||
                  ''
                "
                size="small"
              />
            </a>

            <div class="search-result-head-info">
              <div class="search-result-head-content">
                <a
                  class="user-link"
                  :href="`/user/${
                    aweme_info?.author?.sec_uid ||
                    sub_card_list?.[0]?.card_info.attached_info.aweme_list[0]
                      ?.author.sec_uid
                  }`"
                  target="_blank"
                  rel="noreferrer"
                >
                  <p class="search-result-head-info-name">
                    {{
                      aweme_info?.author?.nickname ||
                      sub_card_list?.[0]?.card_info.attached_info.aweme_list[0]
                        ?.author.nickname
                    }}
                  </p>
                </a>

                <p class="search-result-head-info-time">
                  <span class="dot">·</span>
                  {{
                    formatTime(
                      aweme_info?.create_time ||
                        sub_card_list?.[0]?.card_info.attached_info
                          .aweme_list[0].create_time ||
                        ''
                    )
                  }}
                </p>
              </div>
            </div>
          </div>

          <ellipsis-expand
            class="video-info-desc search"
            style="
              --lineClamp: 2;
              --lineHeight: 26px;
              --maxHeight: 48px;
              margin: 16px 0;
            "
            :description="
              aweme_info?.desc ||
              sub_card_list?.[0]?.card_info.attached_info.aweme_list[0].desc ||
              ''
            "
            :text-extra="
              aweme_info?.text_extra ||
              sub_card_list?.[0]?.card_info.attached_info.aweme_list[0]
                .text_extra ||
              []
            "
          />
        </template>
        <template v-if="sub_card_list">
          <search-hotspot
            :sentence="sub_card_list?.[0]?.card_info.hotspot_info.sentence"
            :sentence_id="
              sub_card_list?.[0]?.card_info.hotspot_info.sentence_id
            "
            :hot_value="sub_card_list?.[0]?.card_info.hotspot_info.hot_value"
            :update_time="
              sub_card_list?.[0]?.card_info.hotspot_info.update_time
            "
          />
        </template>
        <div class="scroll-item-content" ref="videoRefs">
          <div class="scroll-item-player">
            <template v-if="aweme_info">
              <swiper-player
                :aweme-info="aweme_info"
                :isShowAvatar="false"
                :isPlay="isActiveIndex(index)"
                :isShowInfo="false"
              />
            </template>
            <template v-if="sub_card_list">
              <swiper-player
                :aweme-info="
                  sub_card_list[0].card_info.attached_info.aweme_list[0]
                "
                :isShowAvatar="true"
                :isPlay="isActiveIndex(index)"
                :isShowInfo="true"
              >
                <searchSideCard
                  :aweme_list="
                    sub_card_list?.[0]?.card_info.attached_info.aweme_list
                  "
                />
              </swiper-player>
            </template>
          </div>
        </div>

        <template v-if="sub_card_list">
          <template v-for="item in sub_card_list?.[1]?.card_info.baikes">
            <search-baike
              v-if="sub_card_list?.[1]?.type === 999"
              :wiki_doc_id="item.wiki_doc_id"
              :title="item.title"
              :head_image_thin="item.head_image_thin"
              :abstract="item.abstract"
            />
          </template>
        </template>
      </div>
    </li>
  </ul>
</template>

<style lang="scss" scoped>
.scroll-list {
  display: flex;
  flex-wrap: wrap;
  position: relative;

  .scroll-item {
    width: 100%;

    .search-result-card {
      margin-bottom: 32px;

      .search-result-head {
        width: 100%;
        display: flex;
        align-items: center;

        .search-result-head-info {
          flex: 1 1;
          margin-left: 12px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;

          .search-result-head-content {
            align-items: center;
            display: flex;

            .user-link {
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
            }

            .search-result-head-info-name {
              color: var(--color-text-t1);
              font-size: 16px;
              line-height: 24px;
            }

            .search-result-head-info-time {
              color: var(--color-text-t1);
              flex-shrink: 0;
              font-size: 12px;
              font-weight: 400;
              letter-spacing: 0.6px;
              line-height: 20px;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;

              .dot {
                margin: 0 4px;
              }
            }
          }
        }
      }
    }

    .scroll-item-content {
      height: 0;
      padding-top: calc(56.25% + 33px);
      position: relative;
      width: 100%;

      margin-top: 16px;

      .scroll-item-player {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
      }
    }
  }
}
</style>
