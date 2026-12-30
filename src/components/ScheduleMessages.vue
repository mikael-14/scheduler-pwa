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
    <!-- a type that shares a day board: who reads what is written here -->
    <p v-if="boardData" class="-mt-2 text-[11px] text-slate-500 dark:text-slate-400">
      {{ t('board.sharedWith', { type: boardData.type.name, date: boardDayLabel }) }}
      <RouterLink v-if="scheduleId" :to="boardPath" class="ml-1 font-medium text-primary-700 underline dark:text-primary-400">{{ t('board.open') }}</RouterLink>
    </p>

    <NoticesCard v-if="boardData" :notices="boardData.notices" :type-id="boardData.type.id" :type-name="boardData.type.name"
      :date="boardData.date" :online="online" @changed="replaceNotice" @removed="removeNotice" @edit="editNotice" />

    <p v-if="loading" class="text-sm text-slate-500">{{ t('messages.loading') }}</p>
    <p v-else-if="loadError" class="text-sm text-danger-700 dark:text-danger-300">
      {{ loadError }}
      <button type="button" @click="load" class="ml-1 font-medium underline">{{ t('messages.retry') }}</button>
    </p>
    <!-- the thread: part of the page, scrolled with it (no scroll area of its own) -->
    <div v-else-if="messages.length" ref="scroller">
      <ol>
        <template v-for="row in visibleRows" :key="keyOf(row.message)">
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
              <div v-bind="hasActions(row.message) ? { role: 'button', tabindex: 0, 'aria-expanded': selected === keyOf(row.message) } : {}"
                @click="toggle(row.message)" @keydown.enter.prevent="toggle(row.message)" @keydown.space.prevent="toggle(row.message)"
                :class="['rounded-2xl px-3 py-1.5 text-left text-sm transition', bubbleClass(row.message),
                  hasActions(row.message) ? 'cursor-pointer outline-dashed outline-1 outline-offset-2 outline-slate-300 dark:outline-slate-600' : '',
                  selected === keyOf(row.message) ? 'ring-2 ring-primary-300 dark:ring-primary-500/60' : '',
                  editing && keyOf(editing) === keyOf(row.message) ? 'ring-2 ring-amber-400' : '']">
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
                <MessageText v-else :body="row.message.body" :on-color="isMine(row.message)" />
                <!-- mine, or one further down a group: the time small in the corner -->
                <p v-if="isMine(row.message) || !row.first" class="-mb-0.5 mt-0.5 flex items-center justify-end gap-1 text-[10px] leading-none opacity-70">
                  <span v-if="row.message.edited">{{ t('messages.edited') }} ·</span>
                  <time :datetime="row.message.created_at" :title="fullDate(row.message.created_at)">{{ time(row.message.created_at) }}</time>
                  <PencilSquareIcon v-if="hasActions(row.message)" class="h-3 w-3" :title="t('messages.changeable')" :aria-label="t('messages.changeable')" />
                </p>
              </div>
              <div v-if="selected === keyOf(row.message) && hasActions(row.message)" class="mt-1 flex items-center gap-1.5">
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

    <form v-if="online" @submit.prevent="send" class="space-y-1.5">
      <!-- editing one of mine, in the box (as in a chat app) -->
      <p v-if="editing" class="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
        <PencilSquareIcon class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span class="flex-1">{{ t('messages.editing') }}</span>
        <button type="button" @click="stopEditing" class="font-medium underline">{{ t('approvals.cancel') }}</button>
      </p>
      <div class="flex items-end gap-2">
        <label class="sr-only" :for="inputId">{{ placeholder }}</label>
        <!-- one line, growing with what is typed (up to about five); "@" mentions someone -->
        <MentionTextarea ref="input" v-model="draft" class="min-w-0 flex-1" :input-id="inputId" :context="mentionContext"
          :rows="1" :max-height="INPUT_MAX_HEIGHT" :maxlength="MAX_LENGTH" :placeholder="placeholder" :disabled="sending"
          input-class="block w-full resize-none overflow-y-auto rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          @submit="send" />
        <button type="submit" :disabled="!draft.trim() || sending" :aria-label="editing ? t('messages.save') : t('messages.send')"
          :title="editing ? t('messages.save') : t('messages.send')"
          class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-600 text-white shadow-sm hover:bg-primary-500 disabled:opacity-50">
          <CheckIcon v-if="editing" class="h-5 w-5" />
          <PaperAirplaneIcon v-else class="h-5 w-5" />
        </button>
      </div>
      <!-- a notice lasts and reaches whoever goes on that day, also people who join later -->
      <button v-if="boardData" type="button" @click="newNotice"
        class="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10">
        <MegaphoneIcon class="h-4 w-4" aria-hidden="true" />
        {{ t('notices.leaveButton') }}
      </button>
    </form>
    <p v-else class="text-xs text-slate-500">{{ t('messages.offline') }}</p>

    <NoticeDialog v-if="boardData" :open="noticeDialog.open" :notice="noticeDialog.notice" :type-id="boardData.type.id"
      :type-name="boardData.type.name" :default-date="noticeDefaultDate" :today="boardData.today"
      :max-days="boardData.notice_max_days" @close="noticeDialog.open = false" @saved="noticeSaved" />
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch, type Component } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowUturnLeftIcon, ChatBubbleLeftEllipsisIcon, CheckIcon, ChevronUpIcon, MegaphoneIcon, NoSymbolIcon, PaperAirplaneIcon, PencilSquareIcon, TrashIcon, UserMinusIcon, UserPlusIcon } from '@heroicons/vue/20/solid'
import { STATUS_STYLE } from '../utils/statusStyle'
import { t, intlLocale } from '../i18n'
import { schedulesApi, type ScheduleMessage } from '../api/schedules'
import { boardApi, type BoardRef, type DayBoard, type DayNotice, type MentionContext } from '../api/board'
import { apiErrorMessage, isNetworkError } from '../utils/apiError'
import { formatServerDateTime, serverDay } from '../utils/datetime'
import { useAuthStore } from '../stores/auth'
import { useDialogStore } from '../stores/dialog'
import { useToastStore } from '../stores/toast'
import UserAvatar from './common/UserAvatar.vue'
import InactiveBadge from './common/InactiveBadge.vue'
import MentionTextarea from './common/MentionTextarea.vue'
import MessageText from './common/MessageText.vue'
import NoticesCard from './NoticesCard.vue'
import NoticeDialog from './NoticeDialog.vue'

/**
 * A schedule's message thread: updates, information... Anyone who can see the schedule reads and
 * writes. Authors edit or delete their own for a short while (`editable_until`); staff delete
 * any. A deleted one keeps its place, shown as deleted. "@" mentions someone.
 *
 * A schedule whose type shares a day board (`board`, the shelter): one thread with the day's
 * shared messages and this schedule's own events (joined, approved...), what is written goes to
 * everyone on that day, and the day's notices show on top. Without `scheduleId`: the board alone
 * (the day board page).
 */
const props = defineProps<{ scheduleId?: number | null; board?: BoardRef | null; online: boolean }>()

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
const input = ref<InstanceType<typeof MentionTextarea> | null>(null)
const scroller = ref<HTMLElement | null>(null)
const inputId = `message-box-${Math.random().toString(36).slice(2, 8)}`

/** The day board (notices, its type and day), when there is one. */
const boardData = ref<DayBoard | null>(null)

/** Messages of both threads: told apart by scope, as their ids may meet. */
const keyOf = (message: ScheduleMessage) => `${message.scope ?? 'schedule'}-${message.id}`
const byTime = (a: ScheduleMessage, b: ScheduleMessage) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id
const isDay = (message: ScheduleMessage) => message.scope === 'day'

const dayFormat = () => new Intl.DateTimeFormat(intlLocale(), { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
const boardDayLabel = computed(() => (boardData.value ? dayFormat().format(new Date(`${boardData.value.date}T00:00:00Z`)) : ''))
const boardPath = computed(() => (props.board ? `/board/${props.board.type_id}/${props.board.date}` : ''))
const placeholder = computed(() => (boardData.value
  ? t('board.placeholder', { type: boardData.value.type.name, date: boardDayLabel.value })
  : t('messages.placeholder')))
const mentionContext = computed<MentionContext | null>(() => {
  if (props.board) return { typeId: props.board.type_id, date: props.board.date }
  return props.scheduleId ? { scheduleId: props.scheduleId } : null
})

/** After sending: the new message in view, scrolling the page only if it is out of sight. */
const showLatest = async () => {
  await nextTick()
  scroller.value?.querySelector('li:last-child')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

/** The box grows with the text, up to about five lines, then scrolls inside. */
const INPUT_MAX_HEIGHT = 128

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
const selected = ref<string | null>(null)
const hasActions = (message: ScheduleMessage) => props.online && !message.deleted && (mayEdit(message) || mayDelete(message))
const toggle = (message: ScheduleMessage) => {
  if (!hasActions(message)) return
  // selecting text in it is not a tap
  if (window.getSelection()?.toString()) return
  selected.value = selected.value === keyOf(message) ? null : keyOf(message)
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
  messages.value = messages.value.map(m => (keyOf(m) === keyOf(updated) ? updated : m))
}

/** Both threads, merged by time; the board's notices. */
const fetchAll = async (): Promise<ScheduleMessage[]> => {
  const [own, board] = await Promise.all([
    props.scheduleId ? schedulesApi.fetchMessages(props.scheduleId) : Promise.resolve([]),
    // on a schedule, its own thread still shows if the board can't be read
    props.board
      ? boardApi.fetch(props.board.type_id, props.board.date).catch((e) => { if (!props.scheduleId) throw e; return null })
      : Promise.resolve(null),
  ])
  boardData.value = board

  return [...own.map(m => ({ ...m, scope: m.scope ?? 'schedule' as const })), ...(board?.messages ?? [])].sort(byTime)
}

const load = async () => {
  loading.value = true
  loadError.value = null
  try {
    messages.value = await fetchAll()
    shown.value = FIRST_SHOWN
    now.value = Date.now()
  } catch (e) {
    loadError.value = apiErrorMessage(e, t('messages.loadFailed'))
  } finally {
    loading.value = false
  }
}

/** Editing one of mine in the box; null: writing a new one. */
const editing = ref<ScheduleMessage | null>(null)

const stopEditing = () => {
  editing.value = null
  draft.value = ''
  input.value?.reset()
}

const send = async () => {
  const body = (input.value?.text() ?? draft.value).trim()
  if (!body || sending.value) return

  sending.value = true
  try {
    if (editing.value) {
      const message = editing.value
      replace(isDay(message)
        ? await boardApi.updateMessage(message.schedule_type_id!, message.date!, message.id, body)
        : await schedulesApi.updateMessage(props.scheduleId!, message.id, body))
      toast.success(t('messages.updated'))
      stopEditing()
    } else {
      const posted = props.board
        ? await boardApi.postMessage(props.board.type_id, props.board.date, body)
        : await schedulesApi.postMessage(props.scheduleId!, body)
      messages.value = [...messages.value, posted]
      shown.value++ // the new one is added, none of the shown ones goes
      draft.value = ''
      input.value?.reset()
      await nextTick()
      showLatest()
    }
  } catch (e) {
    // what was typed stays, to send again
    toast.error(apiErrorMessage(e, editing.value ? t('messages.saveFailed') : t('messages.sendFailed')))
    if (editing.value && !isNetworkError(e)) {
      stopEditing()
      await load() // e.g. the window just closed
    }
  } finally {
    sending.value = false
    input.value?.focus()
  }
}

/** Mine, within the window: its text goes in the box, with its mentions as names. */
const edit = (message: ScheduleMessage) => {
  editing.value = message
  selected.value = null
  draft.value = input.value?.load(message.body) ?? message.body ?? ''
  input.value?.fit()
  input.value?.focus()
}

const remove = (message: ScheduleMessage) => dialog.confirm({
  title: t('messages.deleteTitle'),
  message: t('messages.deleteBody'),
  tone: 'danger',
  confirmLabel: t('messages.delete'),
  cancelLabel: t('approvals.cancel'),
  onConfirm: async () => {
    try {
      replace(isDay(message)
        ? await boardApi.deleteMessage(message.schedule_type_id!, message.date!, message.id)
        : await schedulesApi.deleteMessage(props.scheduleId!, message.id))
      if (editing.value && keyOf(editing.value) === keyOf(message)) stopEditing()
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
    const fresh = await fetchAll()
    // the new ones show as well, on top of the ones already showing
    shown.value += Math.max(0, fresh.length - messages.value.length)
    messages.value = fresh
    now.value = Date.now()
  } catch {
    // the thread as it was; the next visit loads it again
  }
}
defineExpose({ refresh })

// ---------------------------------------------------------------- notices

const noticeDialog = reactive<{ open: boolean; notice: DayNotice | null }>({ open: false, notice: null })

const addDay = (day: string) => {
  const next = new Date(`${day}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}
/** Left from a schedule, a notice is most likely for the next shift: the next day. On the board page, that day. */
const noticeDefaultDate = computed(() => {
  const board = boardData.value
  if (!board) return ''
  return props.scheduleId ? addDay(board.date) : board.date
})

const newNotice = () => {
  noticeDialog.notice = null
  noticeDialog.open = true
}
const editNotice = (notice: DayNotice) => {
  noticeDialog.notice = notice
  noticeDialog.open = true
}

/** Its days include this board's: shown (or kept) here; otherwise it went to other days. */
const covers = (notice: DayNotice) => !!boardData.value && notice.date <= boardData.value.date && notice.until_date >= boardData.value.date
const replaceNotice = (notice: DayNotice) => {
  const board = boardData.value
  if (!board) return
  const others = board.notices.filter(n => n.id !== notice.id)
  board.notices = covers(notice) ? [...others, notice].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id) : others
}
const removeNotice = (id: number) => {
  if (boardData.value) boardData.value.notices = boardData.value.notices.filter(n => n.id !== id)
}
const noticeSaved = (notice: DayNotice) => {
  noticeDialog.open = false
  replaceNotice(notice)
  if (!covers(notice)) toast.info(t('notices.forOtherDay'))
}

onMounted(load)
watch(() => [props.scheduleId, props.board?.type_id, props.board?.date], () => {
  stopEditing()
  load()
})
</script>
