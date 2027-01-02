/**
 * 短剧付费/解锁状态相关工具。
 * 抖音接口通过每集作品的 charge_info 标记付费内容：
 * - is_charge_content / is_subscribe_content 为 true 表示需要购买或订阅
 * - has_paid 为 true 表示当前账号已购买，可正常播放
 */

export function isPaidLockedAweme(item: any): boolean {
  const charge = item?.charge_info
  if (!charge || typeof charge !== 'object') return false
  if (charge.has_paid === true) return false
  if (charge.is_charge_content === true || charge.is_subscribe_content === true) {
    return true
  }
  return Boolean(String(charge.mask_text || '').trim())
}

export function getPaidMaskText(item: any): string {
  const text = String(item?.charge_info?.mask_text || '').trim()
  return text || '购买后可看'
}

export function getPaidUnlockText(item: any, seriesInfo?: any): string {
  const detailBtnText = String(
    seriesInfo?.series_ui_config?.detail_page_buy_button?.text || ''
  ).trim()
  if (detailBtnText) return detailBtnText
  const noRightText = String(item?.charge_info?.no_right_text || '').trim()
  return noRightText || '购买完整版'
}

export function getPaidBadgeText(seriesInfo?: any): string {
  const label = String(
    seriesInfo?.series_ui_config?.universal_cover_label?.text || ''
  ).trim()
  return label || '付费'
}

export function getSeriesPurchaseUrl(
  seriesId: string,
  seriesInfo?: any
): string {
  const shareUrl = String(seriesInfo?.share_info?.share_url || '').trim()
  if (/^https?:\/\//i.test(shareUrl)) return shareUrl
  if (!seriesId) return ''
  return `https://www.douyin.com/series?modal_id=${encodeURIComponent(seriesId)}`
}
