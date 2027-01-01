<script setup lang="ts">
defineProps({
  dialogTitle: String
})
const show = defineModel({ default: false, required: true })

const emit = defineEmits(['close'])

const close = () => {
  show.value = false
  emit('close')
}
</script>
<template>
  <Teleport to="body">
    <div class="dy-dialog" v-if="show" @click.self="close">
      <div class="dialog-content" role="dialog" aria-modal="true">
        <div class="dialog-header">
          <div class="dialog-title">{{ dialogTitle }}</div>
          <button
            class="dialog-close"
            type="button"
            aria-label="关闭"
            @click="close"
          >
            <svg-icon icon="close" />
          </button>
        </div>
        <div class="dialog-body">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped>
.dy-dialog {
  position: fixed;
  z-index: 999;
  inset: 0;
  background: var(--color-mask-m1);
  display: flex;
  justify-content: center;
  align-items: center;

  .dialog-content {
    display: flex;
    flex-direction: column;
    width: 408px;
    max-width: calc(100vw - 32px);
    height: 589px;
    max-height: calc(100vh - 120px);
    overflow: hidden;
    background: var(--color-bg-b1);
    border-radius: 16px;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.18);
    animation: 0.4s cubic-bezier(0.34, 0.69, 0.1, 1) 0s 1 normal none running
        scaleUp,
      0.2s linear 0s 1 normal none running fadeIn;
  }

  @keyframes scaleUp {
    0% {
      transform: scale(0.8);
    }

    100% {
      transform: scale(1);
    }
  }

  @keyframes fadeIn {
    0% {
      opacity: 0;
    }

    100% {
      opacity: 1;
    }
  }

  .dialog-header {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 60px;
    padding: 0 16px 0 24px;
    border-bottom: 1px solid var(--color-line-l3);
  }

  .dialog-title {
    color: var(--color-text-t1);
    font-size: 18px;
    font-weight: 500;
    line-height: 26px;
  }

  .dialog-close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--color-text-t3);
    font-size: 16px;
    cursor: pointer;
    transition: background-color 0.2s ease, color 0.2s ease,
      transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);

    &:hover {
      background: var(--color-secondary-default);
      color: var(--color-text-t1);
      transform: rotate(90deg);
    }
  }

  .dialog-body {
    flex: 1;
    min-height: 0;
    display: flex;
  }
}
</style>