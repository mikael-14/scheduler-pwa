<template>
  <section class="space-y-3" :aria-label="t('messages.title')">
    <h2 class="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
      <ChatBubbleLeftEllipsisIcon class="h-4 w-4" aria-hidden="true" />
      {{ t('messages.title') }}
      <span v-if="visibleCount" class="text-slate-400">· {{ visibleCount }}</span>
    </h2>

    <p v-if="loading" class="text-sm text-slate-500">{{ t('messages.loading') }}</p>
    <p v-else-if="loadError" class="text-sm text-danger-700 dark:text-danger-300">
      {{ loadError }}
      <button type="button" @click="load" class="ml-1 font-medium underline">{{ t('messages.retry') }}</button>
    </p>
    <ol v-else-if="messages.length" class="space-y-3">
      <li v-for="message in messages" :key="message.id"
        :class="['flex gap-2', isMine(message) ? 'flex-row-reverse' : '']">
        <UserAvatar v-if="!isMine(message)" :name="message.user?.name ?? '?'" :src="message.user?.avatar_url" size="h-7 w-7" class="mt-0.5" />
        <div :class="['flex min-w-0 max-w-[85%] flex-col', isMine(message) ? 'items-end' : 'items-start']">
          <!-- a message with actions: tapped, they show under it (tapped again, they go) -->
          <div v-if="hasActions(message)" role="button" tabindex="0" :aria-expanded="selected === message.id"
            @click="toggle(message)" @keydown.enter.prevent="toggle(message)" @keydown.space.prevent="toggle(message)"
            :class="['cursor-pointer select-text rounded-2xl px-3 py-2 text-left text-sm transition', bubbleClass(message),
              selected === message.id ? 'ring-2 ring-primary-300 dark:ring-primary-500/60' : '']">
            <p v-if="!isMine(message)" class="mb-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              {{ message.user?.name ?? t('messages.unknownAuthor') }}
              <InactiveBadge v-if="message.user?.inactive" class="ml-1 align-middle" />
            </p>
            <p class="whitespace-pre-line break-words">{{ message.body }}</p>
          </div>
          <div v-else :class="['rounded-2xl px-3 py-2 text-sm', bubbleClass(message)]">
            <p v-if="!isMine(message)" class="mb-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              {{ message.user?.name ?? t('messages.unknownAuthor') }}
              <InactiveBadge v-if="message.user?.inactive" class="ml-1 align-middle" />
            </p>
            <p v-if="message.deleted" class="flex items-center gap-1 italic">
              <NoSymbolIcon class="h-3.5 w-3.5" aria-hidden="true" /> {{ t('messages.deleted') }}
            </p>
            <p v-else class="whitespace-pre-line break-words">{{ message.body }}</p>
          </div>
          <div class="mt-0.5 flex items-center gap-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">
            <time :datetime="message.created_at" :title="fullDate(message.created_at)">{{ shortDate(message.created_at) }}</time>
            <span v-if="message.edited">· {{ t('messages.edited') }}</span>
          </div>
          <div v-if="selected === message.id && hasActions(message)" class="mt-1 flex items-center gap-1.5">
            <button v-if="mayEdit(message)" type="button" @click="edit(message)"
              class="inline-flex items-center gap-1 rounded-full border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
              <PencilSquareIcon class="h-3.5 w-3.5" aria-hidden="true" />
              {{ t('messages.edit') }}
            </button>
            <button v-if="mayDelete(message)" type="button" @click="remove(message)"
              class="inline-flex items-center gap-1 rounded-full border border-danger-200 px-2.5 py-1 text-xs font-medium text-danger-700 hover:bg-danger-50 dark:border-danger-500/40 dark:text-danger-300 dark:hover:bg-danger-500/10">
              <TrashIcon class="h-3.5 w-3.5" aria-hidden="true" />
              {{ t('messages.delete') }}
            </button>
          </div>
        </div>
      </li>
    </ol>

    <form v-if="online" @submit.prevent="send" class="flex items-end gap-2">
      <label class="sr-only" for="schedule-message">{{ t('messages.placeholder') }}</label>
      <textarea id="schedule-message" ref="input" v-model="draft" rows="2" :maxlength="MAX_LENGTH"
        :placeholder="t('messages.placeholder')" :disabled="sending"
        @keydown.enter.ctrl.prevent="send" @keydown.enter.meta.prevent="send"
        class="min-w-0 flex-1 resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white"></textarea>
      <button type="submit" :disabled="!draft.trim() || sending" :aria-label="t('messages.send')" :title="t('messages.send')"
        class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-600 text-white shadow-sm hover:bg-primary-500 disabled:opacity-50">
        <PaperAirplaneIcon class="h-5 w-5" />
      </button>
    </form>
    <p v-else class="text-xs text-slate-500">{{ t('messages.offline') }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChatBubbleLeftEllipsisIcon, NoSymbolIcon, PaperAirplaneIcon, PencilSquareIcon, TrashIcon } from '@heroicons/vue/20/solid'
import { t } from '../i18n'
import { schedulesApi, type ScheduleMessage } from '../api/schedules'
import { apiErrorMessage, isNetworkError } from '../utils/apiError'
import { formatServerDateTime } from '../utils/datetime'
import { useAuthStore } from '../stores/auth'
import { useDialogStore } from '../stores/dialog'
import { useToastStore } from '../stores/toast'
import UserAvatar from './common/UserAvatar.vue'
import InactiveBadge from './common/InactiveBadge.vue'

/**
 * A schedule's message thread: updates, information... Anyone who can see the schedule reads and
 * writes. Authors edit or delete their own for a short while (`editable_until`); staff delete
 * any. A deleted one keeps its place, shown as deleted.
 */
const props = defineProps<{ scheduleId: number; online: boolean }>()

/** The API's default (config schedule_messages.max_length); the API has the last word. */
const MAX_LENGTH = 2000

const authStore = useAuthStore()
const dialog = useDialogStore()
const toast = useToastStore()

const messages = ref<ScheduleMessage[]>([])
const loading = ref(true)
const loadError = ref<string | null>(null)
const draft = ref('')
const sending = ref(false)
const input = ref<HTMLTextAreaElement | null>(null)

// the edit / delete buttons go away when their time is up, without reloading
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | undefined

const visibleCount = computed(() => messages.value.filter(m => !m.deleted).length)
const isMine = (message: ScheduleMessage) => !!message.user && message.user.id === authStore.user?.id
const before = (until: string | null | undefined) => !!until && now.value < new Date(until).getTime()

const mayEdit = (message: ScheduleMessage) => message.can.edit && before(message.editable_until)
// staff: no limit (delete_until null); an author: until the window closes
const mayDelete = (message: ScheduleMessage) => message.can.delete
  && (message.can.delete_until ? before(message.can.delete_until) : true)

// the message whose actions are showing (one at a time)
const selected = ref<number | null>(null)
const hasActions = (message: ScheduleMessage) => props.online && !message.deleted && (mayEdit(message) || mayDelete(message))
const toggle = (message: ScheduleMessage) => {
  // selecting text in it is not a tap
  if (window.getSelection()?.toString()) return
  selected.value = selected.value === message.id ? null : message.id
}

const bubbleClass = (message: ScheduleMessage) => {
  if (message.deleted) return 'border border-dashed border-slate-300 text-slate-400 dark:border-slate-700 dark:text-slate-500'
  return isMine(message)
    ? 'bg-primary-600 text-white'
    : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
}

const shortDate = (value: string) => formatServerDateTime(value, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const fullDate = (value: string) => formatServerDateTime(value, { dateStyle: 'full', timeStyle: 'short' })

const replace = (updated: ScheduleMessage) => {
  messages.value = messages.value.map(m => (m.id === updated.id ? updated : m))
}

const load = async () => {
  loading.value = true
  loadError.value = null
  try {
    messages.value = await schedulesApi.fetchMessages(props.scheduleId)
  } catch (e) {
    loadError.value = apiErrorMessage(e, t('messages.loadFailed'))
  } finally {
    loading.value = false
  }
}

const send = async () => {
  const body = draft.value.trim()
  if (!body || sending.value) return

  sending.value = true
  try {
    messages.value = [...messages.value, await schedulesApi.postMessage(props.scheduleId, body)]
    draft.value = ''
  } catch (e) {
    // what was typed stays, to send again
    toast.error(apiErrorMessage(e, t('messages.sendFailed')))
  } finally {
    sending.value = false
    input.value?.focus()
  }
}

const edit = (message: ScheduleMessage) => dialog.prompt({
  title: t('messages.editTitle'),
  confirmLabel: t('messages.save'),
  cancelLabel: t('approvals.cancel'),
  field: { label: t('messages.message'), value: message.body ?? '', maxLength: MAX_LENGTH, rows: 4 },
  onConfirm: async (text) => {
    if (!text.trim()) {
      toast.error(t('messages.emptyBody'))
      throw new Error('empty') // keep the dialog open
    }
    try {
      replace(await schedulesApi.updateMessage(props.scheduleId, message.id, text))
      selected.value = null
      toast.success(t('messages.updated'))
    } catch (e) {
      toast.error(apiErrorMessage(e, t('messages.saveFailed')))
      if (isNetworkError(e)) throw e
      await load() // e.g. the window just closed
    }
  },
})

const remove = (message: ScheduleMessage) => dialog.confirm({
  title: t('messages.deleteTitle'),
  message: t('messages.deleteBody'),
  tone: 'danger',
  confirmLabel: t('messages.delete'),
  cancelLabel: t('approvals.cancel'),
  onConfirm: async () => {
    try {
      replace(await schedulesApi.deleteMessage(props.scheduleId, message.id))
      selected.value = null
      toast.success(t('messages.deletedToast'))
    } catch (e) {
      toast.error(apiErrorMessage(e, t('messages.saveFailed')))
      if (isNetworkError(e)) throw e
      await load()
    }
  },
})

onMounted(() => {
  load()
  clock = setInterval(() => (now.value = Date.now()), 15_000)
})
onBeforeUnmount(() => clearInterval(clock))
watch(() => props.scheduleId, () => {
  draft.value = ''
  load()
})
</script>
