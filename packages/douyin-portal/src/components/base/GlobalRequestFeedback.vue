<script setup lang="ts">
import { computed } from 'vue'
import ErrorPage from '@/components/base/error-page/ErrorPage.vue'
import Loading from '@/components/base/Loading.vue'
import { useGlobalRequestError } from '@/composables/useGlobalRequestError'

const { state, retry } = useGlobalRequestError()

const isNetworkError = computed(() => state.type === 'network')
const title = computed(() =>
  isNetworkError.value ? '网络开小差了' : '服务器开小差了'
)
const description = computed(() =>
  isNetworkError.value
    ? '请检查网络连接后重试'
    : '请稍后重试'
)
</script>

<template>
  <div
    v-if="state.status !== 'idle'"
    class="global-request-layer"
    :class="state.status"
  >
    <div v-if="state.status === 'pending'" class="global-request-loading">
      <Loading :show="true" :isShowText="true" :center="true" text="加载中" />
    </div>
    <ErrorPage
      v-else
      :show="false"
      variant="page"
      :image="isNetworkError ? 'noNetwork-image' : 'serverError-image'"
      :title="title"
      :description="description"
      :showRetry="true"
      retryText="重新加载"
      @retry="retry"
    />
  </div>
</template>

<style scoped>
.global-request-layer {
  position: fixed;
  inset: 0;
  z-index: 600;
  background: var(--color-bg-b0);
}

.global-request-loading {
  position: relative;
  width: 100%;
  height: 100%;
}
</style>
