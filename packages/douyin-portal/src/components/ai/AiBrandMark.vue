<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number
  }>(),
  { size: 24 }
)
</script>

<template>
  <svg
    class="ai-brand-mark"
    :width="size"
    :height="size"
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <g>
      <path
        d="M16 4.3c2.58 2.38 3.87 4.9 3.87 7.55 0 1.68-.64 3.22-1.83 4.63-.62.69-1.32 1.3-2.04 1.87-.72-.57-1.42-1.18-2.04-1.87-1.19-1.41-1.83-2.95-1.83-4.63 0-2.65 1.29-5.17 3.87-7.55Z"
        fill="currentColor"
        opacity="0.92"
      />
    </g>
    <g transform="rotate(90 16 16)">
      <path
        d="M16 4.3c2.58 2.38 3.87 4.9 3.87 7.55 0 1.68-.64 3.22-1.83 4.63-.62.69-1.32 1.3-2.04 1.87-.72-.57-1.42-1.18-2.04-1.87-1.19-1.41-1.83-2.95-1.83-4.63 0-2.65 1.29-5.17 3.87-7.55Z"
        fill="currentColor"
        opacity="0.92"
      />
    </g>
    <g transform="rotate(180 16 16)">
      <path
        d="M16 4.3c2.58 2.38 3.87 4.9 3.87 7.55 0 1.68-.64 3.22-1.83 4.63-.62.69-1.32 1.3-2.04 1.87-.72-.57-1.42-1.18-2.04-1.87-1.19-1.41-1.83-2.95-1.83-4.63 0-2.65 1.29-5.17 3.87-7.55Z"
        fill="currentColor"
        opacity="0.92"
      />
    </g>
    <g transform="rotate(270 16 16)">
      <path
        d="M16 4.3c2.58 2.38 3.87 4.9 3.87 7.55 0 1.68-.64 3.22-1.83 4.63-.62.69-1.32 1.3-2.04 1.87-.72-.57-1.42-1.18-2.04-1.87-1.19-1.41-1.83-2.95-1.83-4.63 0-2.65 1.29-5.17 3.87-7.55Z"
        fill="currentColor"
        opacity="0.92"
      />
    </g>
    <circle cx="16" cy="16" r="2.2" fill="#fe2c55" />
    <circle cx="16" cy="16" r="4.9" stroke="#25f4ee" stroke-opacity="0.5" stroke-width="1.2" />
  </svg>
</template>

<style scoped>
.ai-brand-mark {
  display: block;
  flex-shrink: 0;
}
</style>
