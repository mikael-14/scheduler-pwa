<template>
  <!-- what someone wrote, as written; mentions highlighted (the signed-in user's own the most) -->
  <p class="whitespace-pre-line break-words"><template v-for="(segment, index) in segments" :key="index"><span
    v-if="'mention' in segment" :title="segment.mention.name"
    :class="['font-semibold', segment.mention.id === myId
      ? (onColor ? 'rounded bg-white/25 px-0.5' : 'rounded bg-primary-100 px-0.5 text-primary-800 dark:bg-primary-500/20 dark:text-primary-200')
      : (onColor ? 'underline decoration-white/60 underline-offset-2' : 'text-primary-700 dark:text-primary-300')]">@{{ segment.mention.name }}</span><template
    v-else>{{ segment.text }}</template></template></p>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { mentionSegments } from '../../utils/mentions'
import { useAuthStore } from '../../stores/auth'

const props = defineProps<{
  body: string | null | undefined
  /** on a coloured bubble (the user's own messages) */
  onColor?: boolean
}>()

const authStore = useAuthStore()
const myId = computed(() => authStore.user?.id)
const segments = computed(() => mentionSegments(props.body))
</script>
