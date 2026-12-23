<template>
  <!-- a tap on the card opens the schedule (everything else is done there); the buttons only decide -->
  <li :role="linked ? 'link' : undefined" :tabindex="linked ? 0 : undefined"
    @click="linked && emit('open')" @keydown.enter.self="linked && emit('open')"
    :style="{ borderLeftWidth: '4px', borderLeftColor: item.schedule_type?.color || '#94a3b8' }"
    :class="['page-card border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900', linked ? 'cursor-pointer transition hover:border-slate-300 dark:hover:border-slate-700' : '']">
    <div class="flex items-start gap-3">
      <!-- the owner's photo (the type's colour is the card's left border) -->
      <UserAvatar :name="item.user?.name ?? '?'" :src="item.user?.avatar_url" size="h-10 w-10" class="shrink-0" />
      <div class="min-w-0 flex-1">
        <div class="flex items-start gap-2">
          <p class="min-w-0 flex-1 text-sm font-semibold text-slate-900 dark:text-white">
            {{ item.user?.name ?? t('approvals.unknownUser') }}
            <InactiveBadge v-if="item.user?.inactive" class="align-middle" />
            <span class="font-normal text-slate-500 dark:text-slate-400">· {{ item.schedule_type?.name }}</span>
          </p>
          <!-- there is talk on it: how many messages (all of them, not unread ones) -->
          <span v-if="item.messages_count" :title="t('approvals.messagesCount', { count: item.messages_count })"
            :aria-label="t('approvals.messagesCount', { count: item.messages_count })"
            class="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <ChatBubbleLeftEllipsisIcon class="h-3.5 w-3.5" aria-hidden="true" />
            {{ item.messages_count }}
          </span>
        </div>
        <p class="text-sm text-slate-600 dark:text-slate-300">{{ when }}</p>
        <div v-if="item.participant_people?.length" class="mt-2 flex flex-wrap items-center gap-1.5">
          <span class="text-xs text-slate-500 dark:text-slate-400">{{ t('approvals.participants') }}:</span>
          <span v-for="person in item.participant_people" :key="person.id"
            class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-0.5 pl-0.5 pr-2 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <UserAvatar :name="person.name" :src="person.avatar_url" size="h-5 w-5" />
            {{ person.name }}
            <InactiveBadge v-if="person.inactive" />
          </span>
        </div>
        <p v-if="item.description" class="mt-1 text-sm text-slate-600 dark:text-slate-300">{{ item.description }}</p>
        <ApprovalProblem :problem="item.approval_problem" />
      </div>
    </div>

    <!-- as the schedule's page: reject / approve in two halves; cancel (only their own) above them -->
    <div class="mt-4 space-y-2">
      <button v-if="item.can_cancel" type="button" @click.stop="emit('cancel')" :disabled="offline"
        :title="offline ? t('offline.needsConnection') : undefined"
        :class="[BUTTON, 'w-full justify-center font-medium disabled:opacity-50', ACTION_BUTTON.cancel]">
        <MinusCircleIcon class="h-4 w-4" aria-hidden="true" />
        {{ t('schedule.cancelSchedule') }}
      </button>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" @click.stop="emit('decide', 'reject')" :disabled="offline"
          :title="offline ? t('offline.needsConnection') : undefined"
          :class="[BUTTON, 'justify-center font-semibold disabled:opacity-50', ACTION_BUTTON.reject]">
          <XCircleIcon class="h-4 w-4" aria-hidden="true" />
          {{ t('approvals.reject') }}
        </button>
        <button type="button" @click.stop="emit('decide', 'approve')" :disabled="offline || !!item.approval_problem"
          :title="offline ? t('offline.needsConnection') : item.approval_problem ?? undefined"
          :class="[BUTTON, 'justify-center font-semibold disabled:opacity-50', ACTION_BUTTON.approve]">
          <CheckCircleIcon class="h-4 w-4" aria-hidden="true" />
          {{ t('approvals.approve') }}
        </button>
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
import { ChatBubbleLeftEllipsisIcon, CheckCircleIcon, MinusCircleIcon, XCircleIcon } from '@heroicons/vue/20/solid'
import { t } from '../i18n'
import type { PendingSchedule } from '../api/schedules'
import { ACTION_BUTTON } from '../utils/statusStyle'
import ApprovalProblem from './common/ApprovalProblem.vue'
import UserAvatar from './common/UserAvatar.vue'
import InactiveBadge from './common/InactiveBadge.vue'

/** One schedule waiting for a decision. `when`: its time as the list shows it (the day may be in the heading). */
defineProps<{ item: PendingSchedule; when: string; linked: boolean; offline: boolean }>()
const emit = defineEmits<{ open: []; cancel: []; decide: [action: 'approve' | 'reject'] }>()

const BUTTON = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition'
</script>
