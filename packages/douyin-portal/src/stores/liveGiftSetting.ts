import { reactive } from 'vue'

export interface LiveGiftSettingState {
  /** 屏蔽礼物特效 */
  blockGiftEffect: boolean
  /** 快捷键送礼 */
  shortcutSendGift: boolean
}

export const liveGiftSettingStore = reactive<LiveGiftSettingState>({
  blockGiftEffect: false,
  shortcutSendGift: false
})
