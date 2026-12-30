<template>
  <!-- there is talk on it: its messages (and its day board's), and the notices for that day -->
  <span v-if="messages || notices" class="inline-flex shrink-0 items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
    <span v-if="messages" class="inline-flex items-center gap-0.5" :title="messagesLabel" :aria-label="messagesLabel">
      <ChatBubbleLeftEllipsisIcon class="h-4 w-4" aria-hidden="true" />{{ messages }}
    </span>
    <span v-if="notices" class="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-400" :title="noticesLabel" :aria-label="noticesLabel">
      <MegaphoneIcon class="h-4 w-4" aria-hidden="true" />{{ notices }}
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ChatBubbleLeftEllipsisIcon, MegaphoneIcon } from '@heroicons/vue/20/solid'
import type { Schedule } from '../../api/schedules'
import { t } from '../../i18n'

const props = defineProps<{ schedule: Schedule }>()

/** the schedule's own messages and, on a shared day board, that day's */
const messages = computed(() => (props.schedule.messages_count ?? 0) + (props.schedule.day_messages_count ?? 0))
const notices = computed(() => props.schedule.day_notices_count ?? 0)
const messagesLabel = computed(() => t('approvals.messagesCount', { count: messages.value }))
const noticesLabel = computed(() => t('board.noticesCount', { count: notices.value }))
</script>
