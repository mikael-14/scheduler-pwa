<template>
  <section class="space-y-3" :aria-label="t('messages.title')">
    <h2 class="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
      <ChatBubbleLeftEllipsisIcon class="h-4 w-4" aria-hidden="true" />
      {{ t('messages.title') }}
      <span v-if="visibleCount" class="text-slate-400">· {{ visibleCount }}</span>
      <!-- the latest few first; the earlier ones on request, a few more each time -->
      <button v-if="!loading && !loadError && hiddenCount" type="button" @click="showEarlier"
        class="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium text-primary-700 hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-500/10">
        <ChevronUpIcon class="h-3.5 w-3.5" aria-hidden="true" />
        {{ t('messages.earlier', { count: hiddenCount }) }}
      </button>
    </h2>

    <p v-if="loading" class="text-sm text-slate-500">{{ t('messages.loading') }}</p>
    <p v-else-if="loadError" class="text-sm text-danger-700 dark:text-danger-300">
      {{ loadError }}
      <button type="button" @click="load" class="ml-1 font-medium underline">{{ t('messages.retry') }}</button>
    </p>
    <!-- the thread: part of the page, scrolled with it (no scroll area of its own) -->
    <div v-else-if="messages.length" ref="scroller">
      <ol>
        <template v-for="row in visibleRows" :key="row.message.id">
          <!-- a new day: its date once, instead of on every message -->
          <li v-if="row.day" role="separator" class="flex justify-center py-1">
            <span class="rounded-full bg-slate-100/90 px-2 py-px text-[10px] font-medium text-slate-600 shadow-sm backdrop-blur dark:bg-slate-800/90 dark:text-slate-300">
              {{ row.day }}
            </span>
          </li>
          <!-- a decision without a message: one centred line, "Mickael · Aprovou · 16:36" -->
          <li v-if="isEvent(row.message)" class="flex justify-center py-1.5">
            <span :class="['inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px]', kindStyle(row.message.kind!).badge]">
              <component :is="kindStyle(row.message.kind!).icon" class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span class="truncate">
                <span class="font-semibold">{{ row.message.user?.name ?? t('messages.unknownAuthor') }}</span>
                · {{ t(`messages.kind.${row.message.kind}`) }} ·
                <time :datetime="row.message.created_at" :title="fullDate(row.message.created_at)">{{ time(row.message.created_at) }}</time>
              </span>
            </span>
          </li>
          <!-- the same person again within a few minutes: under the previous one, without their
               avatar and name again -->
          <li v-else :class="['flex gap-2', isMine(row.message) ? 'flex-row-reverse' : '', row.first ? 'pt-2.5' : 'pt-0.5']">
            <template v-if="!isMine(row.message)">
              <UserAvatar v-if="row.first" :name="row.message.user?.name ?? '?'" :src="row.message.user?.avatar_url" size="h-7 w-7" class="mt-0.5" />
              <span v-else class="w-7 shrink-0" aria-hidden="true"></span>
            </template>
            <div :class="['flex min-w-0 max-w-[85%] flex-col', isMine(row.message) ? 'items-end' : 'items-start']">
              <!-- a message its reader may still edit or delete: a dashed outline and a pencil by its
                   time; tapped, its actions show under it (tapped again, they go). Worked out when the
                   thread loads: the server refuses once the time is up, and the thread reloads. -->
              <div v-bind="hasActions(row.message) ? { role: 'button', tabindex: 0, 'aria-expanded': selected === row.message.id } : {}"
                @click="toggle(row.message)" @keydown.enter.prevent="toggle(row.message)" @keydown.space.prevent="toggle(row.message)"
                :class="['rounded-2xl px-3 py-1.5 text-left text-sm transition', bubbleClass(row.message),
                  hasActions(row.message) ? 'cursor-pointer outline-dashed outline-1 outline-offset-2 outline-slate-300 dark:outline-slate-600' : '',
                  selected === row.message.id ? 'ring-2 ring-primary-300 dark:ring-primary-500/60' : '']">
                <!-- someone else's, first of a group: "Name · 16:36" -->
                <p v-if="!isMine(row.message) && row.first" class="mb-0.5 flex flex-wrap items-center gap-x-1.5 text-xs">
                  <span class="font-semibold text-slate-600 dark:text-slate-300">{{ row.message.user?.name ?? t('messages.unknownAuthor') }}</span>
                  <InactiveBadge v-if="row.message.user?.inactive" />
                  <span class="flex items-center gap-1 text-[11px] opacity-70">
                    <time :datetime="row.message.created_at" :title="fullDate(row.message.created_at)">{{ time(row.message.created_at) }}</time>
                    <span v-if="row.message.edited">· {{ t('messages.edited') }}</span>
                    <PencilSquareIcon v-if="hasActions(row.message)" class="h-3 w-3" :title="t('messages.changeable')" :aria-label="t('messages.changeable')" />
                  </span>
                </p>
                <!-- posted with a decision (cancelled, approved, left...): which one -->
                <span v-if="row.message.kind && !row.message.deleted"
                  :class="['mb-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', kindStyle(row.message.kind).badge]">
                  <component :is="kindStyle(row.message.kind).icon" class="h-3.5 w-3.5" aria-hidden="true" />
                  {{ t(`messages.kind.${row.message.kind}`) }}
                </span>
                <p v-if="row.message.deleted" class="flex items-center gap-1 italic">
                  <NoSymbolIcon class="h-3.5 w-3.5" aria-hidden="true" /> {{ t('messages.deleted') }}
                </p>
                <p v-else class="whitespace-pre-line break-words">{{ row.message.body }}</p>
                <!-- mine, or one further down a group: the time small in the corner -->
                <p v-if="isMine(row.message) || !row.first" class="-mb-0.5 mt-0.5 flex items-center justify-end gap-1 text-[10px] leading-none opacity-70">
                  <span v-if="row.message.edited">{{ t('messages.edited') }} ·</span>
                  <time :datetime="row.message.created_at" :title="fullDate(row.message.created_at)">{{ time(row.message.created_at) }}</time>
                  <PencilSquareIcon v-if="hasActions(row.message)" class="h-3 w-3" :title="t('messages.changeable')" :aria-label="t('messages.changeable')" />
                </p>
              </div>
              <div v-if="selected === row.message.id && hasActions(row.message)" class="mt-1 flex items-center gap-1.5">
                <button v-if="mayEdit(row.message)" type="button" @click="edit(row.message)"
                  class="inline-flex items-center gap-1 rounded-full border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                  <PencilSquareIcon class="h-3.5 w-3.5" aria-hidden="true" />
                  {{ t('messages.edit') }}
                </button>
                <button v-if="mayDelete(row.message)" type="button" @click="remove(row.message)"
                  class="inline-flex items-center gap-1 rounded-full border border-danger-200 px-2.5 py-1 text-xs font-medium text-danger-700 hover:bg-danger-50 dark:border-danger-500/40 dark:text-danger-300 dark:hover:bg-danger-500/10">
                  <TrashIcon class="h-3.5 w-3.5" aria-hidden="true" />
                  {{ t('messages.delete') }}
                </button>
              </div>
            </div>
          </li>
        </template>
      </ol>
    </div>

    <form v-if="online" @submit.prevent="send" class="flex items-end gap-2">
      <label class="sr-only" for="schedule-message">{{ t('messages.placeholder') }}</label>
      <!-- one line, growing with what is typed (up to about five) -->
      <textarea id="schedule-message" ref="input" v-model="draft" rows="1" :maxlength="MAX_LENGTH"
        :placeholder="t('messages.placeholder')" :disabled="sending" @input="fitInput"
        @keydown.enter.ctrl.prevent="send" @keydown.enter.meta.prevent="send"
        class="min-w-0 flex-1 resize-none overflow-y-auto rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white"></textarea>
      <button type="submit" :disabled="!draft.trim() || sending" :aria-label="t('messages.send')" :title="t('messages.send')"
        class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-600 text-white shadow-sm hover:bg-primary-500 disabled:opacity-50">
        <PaperAirplaneIcon class="h-5 w-5" />
      </button>
    </form>
    <p v-else class="text-xs text-slate-500">{{ t('messages.offline') }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch, type Component } from 'vue'
import { ArrowUturnLeftIcon, ChatBubbleLeftEllipsisIcon, ChevronUpIcon, NoSymbolIcon, PaperAirplaneIcon, PencilSquareIcon, TrashIcon, UserMinusIcon, UserPlusIcon } from '@heroicons/vue/20/solid'
import { STATUS_STYLE } from '../utils/statusStyle'
import { t } from '../i18n'
import { schedulesApi, type ScheduleMessage } from '../api/schedules'
import { apiErrorMessage, isNetworkError } from '../utils/apiError'
import { formatServerDateTime, serverDay } from '../utils/datetime'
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
const scroller = ref<HTMLElement | null>(null)

/** After sending: the new message in view, scrolling the page only if it is out of sight. */
const showLatest = async () => {
  await nextTick()
  scroller.value?.querySelector('li:last-child')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

/** The box grows with the text, up to about five lines, then scrolls inside. */
const INPUT_MAX_HEIGHT = 128
const fitInput = () => {
  const el = input.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, INPUT_MAX_HEIGHT)}px`
}

/** Messages of the same person this close together go under each other, as one group. */
const GROUP_MINUTES = 10

/**
 * Each message with what goes before it: the day's date when a new day starts (`day`), and
 * whether it starts a group (`first`: avatar and name) or follows the same person's.
 */
/** "Hoje", "Ontem", or the date (with the year when it is not this one). */
const dayLabel = (value: string) => {
  const day = serverDay(value)
  const today = serverDay(new Date())
  if (day === today) return t('messages.today')
  if (day === serverDay(new Date(Date.now() - 86_400_000))) return t('messages.yesterday')

  return formatServerDateTime(value, { weekday: 'short', day: 'numeric', month: 'short', ...(day.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}) })
}

const rows = computed(() => messages.value.map((message, index) => {
    const previous = messages.value[index - 1]
    const day = serverDay(message.created_at)
    const newDay = !previous || serverDay(previous.created_at) !== day
    const sameAuthor = !!previous && !isEvent(previous) && !!message.user && previous.user?.id === message.user.id
    const close = !!previous
      && new Date(message.created_at).getTime() - new Date(previous.created_at).getTime() < GROUP_MINUTES * 60_000

    return {
      message,
      day: newDay ? dayLabel(message.created_at) : null,
      first: newDay || !sameAuthor || !close,
    }
}))

/** How many of the latest messages show at first, and how many more each tap adds. */
const FIRST_SHOWN = 5
const MORE_EACH_TIME = 10
const shown = ref(FIRST_SHOWN)
const hiddenCount = computed(() => Math.max(0, rows.value.length - shown.value))
const showEarlier = () => (shown.value += MORE_EACH_TIME)

/**
 * The latest `shown` rows. The first one shown always has its day and starts a group: what was
 * before it is hidden.
 */
const visibleRows = computed(() => rows.value.slice(hiddenCount.value).map((row, index) => index === 0
  ? { ...row, first: true, day: row.day ?? dayLabel(row.message.created_at) }
  : row))

// who may still edit / delete what, as of when the thread loaded (no timer: once the time is up
// the server refuses, and the thread reloads)
const now = ref(Date.now())

/** A decision posted without a message: an event line, not a message. */
const isEvent = (message: ScheduleMessage) => !message.deleted && (message.event ?? (message.body === null && !!message.kind))
// what people wrote: events are not counted
const visibleCount = computed(() => messages.value.filter(m => !m.deleted && !isEvent(m)).length)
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
  if (!hasActions(message)) return
  // selecting text in it is not a tap
  if (window.getSelection()?.toString()) return
  selected.value = selected.value === message.id ? null : message.id
}

/** The decision a message came with: a status in its colour and icon, or leaving / reopening. */
const KIND_STYLE: Record<string, { icon: Component; badge: string }> = {
  joined: { icon: UserPlusIcon, badge: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100' },
  left: { icon: UserMinusIcon, badge: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100' },
  reopened: { icon: ArrowUturnLeftIcon, badge: 'bg-primary-100 text-primary-800 dark:bg-primary-500/15 dark:text-primary-300' },
}
const kindStyle = (kind: string) => KIND_STYLE[kind] ?? STATUS_STYLE[kind] ?? { icon: ChatBubbleLeftEllipsisIcon, badge: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100' }

const bubbleClass = (message: ScheduleMessage) => {
  if (message.deleted) return 'border border-dashed border-slate-300 text-slate-400 dark:border-slate-700 dark:text-slate-500'
  return isMine(message)
    ? 'bg-primary-600 text-white'
    : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
}

const time = (value: string) => formatServerDateTime(value, { hour: '2-digit', minute: '2-digit' })
const fullDate = (value: string) => formatServerDateTime(value, { dateStyle: 'full', timeStyle: 'short' })

const replace = (updated: ScheduleMessage) => {
  messages.value = messages.value.map(m => (m.id === updated.id ? updated : m))
}

const load = async () => {
  loading.value = true
  loadError.value = null
  try {
    messages.value = await schedulesApi.fetchMessages(props.scheduleId)
    shown.value = FIRST_SHOWN
    now.value = Date.now()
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
    shown.value++ // the new one is added, none of the shown ones goes
    draft.value = ''
    await nextTick()
    fitInput()
    showLatest()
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

/**
 * After an action on the schedule (a decision, joining, leaving...): fetch the thread again
 * without the loading state, so what shows stays and what it added appears at the bottom.
 */
const refresh = async () => {
  if (loading.value || loadError.value) return load()
  try {
    const fresh = await schedulesApi.fetchMessages(props.scheduleId)
    // the new ones show as well, on top of the ones already showing
    shown.value += Math.max(0, fresh.length - messages.value.length)
    messages.value = fresh
    now.value = Date.now()
  } catch {
    // the thread as it was; the next visit loads it again
  }
}
defineExpose({ refresh })

onMounted(load)
watch(() => props.scheduleId, () => {
  draft.value = ''
  load()
})
</script>
