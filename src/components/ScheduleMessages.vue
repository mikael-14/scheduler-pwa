<template>
  <section class="space-y-3" :aria-label="t('messages.title')">
    <!-- a shared type: the day's chat, in its own colour; otherwise this schedule's messages -->
    <h2 :class="['flex items-center gap-1.5 text-xs font-medium', boardData ? 'text-teal-700 dark:text-teal-300' : 'text-slate-500 dark:text-slate-400']">
      <component :is="boardData ? ChatBubbleLeftRightIcon : ChatBubbleLeftEllipsisIcon" class="h-4 w-4" aria-hidden="true" />
      {{ boardData ? t('board.dayChat', { type: boardData.type.name, date: boardDayLabel }) : t('messages.title') }}
      <span v-if="visibleCount" class="opacity-70">· {{ visibleCount }}</span>
      <!-- the latest few first; the earlier ones on request, a few more each time -->
      <button v-if="!loading && !loadError && hiddenCount" type="button" @click="showEarlier"
        class="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium text-primary-700 hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-500/10">
        <ChevronUpIcon class="h-3.5 w-3.5" aria-hidden="true" />
        {{ t('messages.earlier', { count: hiddenCount }) }}
      </button>
    </h2>
    <!-- a type that shares a day board: who reads what is written here -->
    <p v-if="boardData" class="-mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg bg-teal-50 px-2.5 py-1.5 text-[11px] text-teal-800 dark:bg-teal-500/10 dark:text-teal-200">
      <UsersIcon class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span class="min-w-0 flex-1">{{ readersLabel }}</span>
      <RouterLink v-if="scheduleId" :to="boardPath" class="font-semibold underline">{{ t('board.open') }}</RouterLink>
    </p>

    <PinsCard v-if="boardData" :pins="boardData.pins" :type-id="boardData.type.id" :type-name="boardData.type.name"
      :date="boardData.date" :today="boardData.today" :max-days="boardData.pin_max_days" :online="online" @changed="syncPin" />

    <!-- how the day before went (day reports), for the next team: folded until tapped -->
    <section v-if="boardData?.previous_reports.length" class="rounded-xl border border-teal-200 bg-white dark:border-teal-500/30 dark:bg-slate-900">
      <button type="button" @click="reportsOpen = !reportsOpen" :aria-expanded="reportsOpen"
        class="flex w-full items-center gap-1.5 px-3 py-2 text-left text-xs font-semibold text-teal-800 dark:text-teal-200">
        <ClipboardDocumentCheckIcon class="h-4 w-4" aria-hidden="true" />
        <span class="flex-1">{{ t('board.previousReports', { date: previousDayLabel, count: boardData.previous_reports.length }) }}</span>
        <ChevronDownIcon :class="['h-4 w-4 transition', reportsOpen ? 'rotate-180' : '']" aria-hidden="true" />
      </button>
      <ul v-if="reportsOpen" class="space-y-2 border-t border-teal-100 px-3 py-2 dark:border-teal-500/20">
        <li v-for="report in boardData.previous_reports" :key="report.id" class="text-sm text-slate-900 dark:text-slate-100">
          <p class="text-xs font-semibold text-slate-600 dark:text-slate-300">{{ report.user?.name ?? t('messages.unknownAuthor') }} · {{ time(report.created_at) }}</p>
          <MessageText :body="report.body" />
        </li>
      </ul>
    </section>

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
            <span :class="['inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px]',
              isPrivate(row.message) ? 'border border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200' : kindStyle(row.message.kind!).badge]">
              <component :is="kindStyle(row.message.kind!).icon" class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span class="truncate">
                <span v-if="isPrivate(row.message)" class="sr-only">{{ t('board.privateMark') }}:</span>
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
              <!-- a message its reader may still edit, delete or pin: a pencil by its time; tapped, its
                   actions show under it (tapped again, they go). Held down (or right-clicked): a menu
                   with them and "Copy", for any message. Worked out when the thread loads: the server
                   refuses once the time is up, and the thread reloads. Only this schedule's (on a day's
                   chat): an outlined bubble instead of a filled one. -->
              <div v-bind="hasActions(row.message) ? { role: 'button', tabindex: 0, 'aria-expanded': selected === keyOf(row.message) } : {}"
                @click="onTap(row.message)" @keydown.enter.prevent="toggle(row.message)" @keydown.space.prevent="toggle(row.message)"
                @pointerdown="pressStart($event, row.message)" @pointermove="pressMove" @pointerup="pressEnd" @pointerleave="pressEnd" @pointercancel="pressEnd"
                @contextmenu.prevent="openMenu(row.message)"
                :class="['rounded-2xl px-3 py-1.5 text-left text-sm transition [-webkit-touch-callout:none] [@media(pointer:coarse)]:select-none', bubbleClass(row.message),
                  hasActions(row.message) ? 'cursor-pointer' : '',
                  selected === keyOf(row.message) ? 'ring-2 ring-primary-300 dark:ring-primary-500/60' : '',
                  editing && keyOf(editing) === keyOf(row.message) ? 'ring-2 ring-amber-400' : '']">
                <!-- someone else's, first of a group: "Name · 16:36" -->
                <p v-if="!isMine(row.message) && row.first" class="mb-0.5 flex flex-wrap items-center gap-x-1.5 text-xs">
                  <span class="font-semibold text-slate-600 dark:text-slate-300">{{ row.message.user?.name ?? t('messages.unknownAuthor') }}</span>
                  <InactiveBadge v-if="row.message.user?.inactive" />
                  <span class="flex items-center gap-1 text-[11px] opacity-70">
                    <time :datetime="row.message.created_at" :title="fullDate(row.message.created_at)">{{ time(row.message.created_at) }}</time>
                    <span v-if="row.message.edited">· {{ t('messages.edited') }}</span>
                    <MegaphoneIcon v-if="row.message.pinned_until && !row.message.deleted" class="h-3 w-3 text-amber-600 dark:text-amber-400" :title="t('board.pinnedMark')" :aria-label="t('board.pinnedMark')" />
                    <PencilSquareIcon v-if="hasActions(row.message)" class="h-3 w-3" :title="t('messages.changeable')" :aria-label="t('messages.changeable')" />
                  </span>
                </p>
                <!-- on a day's chat: only this schedule's people read it (the outline shows it) -->
                <span v-if="isPrivate(row.message)" class="sr-only">{{ t('board.privateMark') }}.</span>
                <!-- posted with a decision (cancelled, approved, left...): which one; or a day report -->
                <span v-if="row.message.kind && !row.message.deleted"
                  :class="['mb-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', kindStyle(row.message.kind).badge]">
                  <component :is="kindStyle(row.message.kind).icon" class="h-3.5 w-3.5" aria-hidden="true" />
                  {{ t(`messages.kind.${row.message.kind}`) }}
                </span>
                <p v-if="row.message.deleted" class="flex items-center gap-1 italic">
                  <NoSymbolIcon class="h-3.5 w-3.5" aria-hidden="true" /> {{ t('messages.deleted') }}
                </p>
                <MessageText v-else :body="row.message.body" :on-color="onColor(row.message)" />
                <!-- mine, or one further down a group: the time small in the corner -->
                <p v-if="isMine(row.message) || !row.first" class="-mb-0.5 mt-0.5 flex items-center justify-end gap-1 text-[10px] leading-none opacity-70">
                  <span v-if="row.message.edited">{{ t('messages.edited') }} ·</span>
                  <time :datetime="row.message.created_at" :title="fullDate(row.message.created_at)">{{ time(row.message.created_at) }}</time>
                  <MegaphoneIcon v-if="row.message.pinned_until && !row.message.deleted" :class="['h-3 w-3', onColor(row.message) ? '' : 'text-amber-600 dark:text-amber-400']" :title="t('board.pinnedMark')" :aria-label="t('board.pinnedMark')" />
                  <PencilSquareIcon v-if="hasActions(row.message)" class="h-3 w-3" :title="t('messages.changeable')" :aria-label="t('messages.changeable')" />
                </p>
              </div>
              <div v-if="selected === keyOf(row.message) && hasActions(row.message)" class="mt-1 flex items-center gap-1.5">
                <button v-if="mayEdit(row.message)" type="button" @click="edit(row.message)"
                  class="inline-flex items-center gap-1 rounded-full border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                  <PencilSquareIcon class="h-3.5 w-3.5" aria-hidden="true" />
                  {{ t('messages.edit') }}
                </button>
                <button v-if="mayPin(row.message)" type="button" @click="togglePin(row.message)"
                  class="inline-flex items-center gap-1 rounded-full border border-amber-300 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-50 dark:border-amber-500/40 dark:text-amber-300 dark:hover:bg-amber-500/10">
                  <MegaphoneIcon class="h-3.5 w-3.5" aria-hidden="true" />
                  {{ row.message.pinned_until ? t('pins.unpin') : t('pins.pin') }}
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
      <!-- telling how the day went: everyone who reads the board is told -->
      <p v-else-if="mode === 'report'" class="flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-1.5 text-xs text-teal-800 dark:bg-teal-500/10 dark:text-teal-200">
        <ClipboardDocumentCheckIcon class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span class="flex-1">{{ t('board.writingReport') }}</span>
        <button type="button" @click="mode = 'day'" class="font-medium underline">{{ t('approvals.cancel') }}</button>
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
          :class="['inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm disabled:opacity-50',
            boardData && mode !== 'private' ? 'bg-teal-600 hover:bg-teal-500' : 'bg-primary-600 hover:bg-primary-500']">
          <CheckIcon v-if="editing" class="h-5 w-5" />
          <PaperAirplaneIcon v-else class="h-5 w-5" />
        </button>
      </div>
      <!-- on a day board: who it is for, pinned, or how the day went -->
      <div v-if="boardData && !editing && mode !== 'report'" class="flex flex-wrap items-center gap-1.5">
        <div v-if="scheduleId" role="radiogroup" :aria-label="t('board.audience')"
          class="inline-flex items-center rounded-full border border-slate-300 p-0.5 text-xs font-semibold dark:border-slate-600">
          <span class="px-1.5 text-slate-500 dark:text-slate-400" aria-hidden="true">{{ t('board.audience') }}:</span>
          <button type="button" role="radio" :aria-checked="mode !== 'private'" @click="mode = 'day'"
            :class="['inline-flex items-center gap-1 rounded-full px-2.5 py-0.5', mode !== 'private' ? 'bg-teal-600 text-white' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800']">
            <UsersIcon class="h-3.5 w-3.5" aria-hidden="true" />
            {{ t('board.toDay') }}
          </button>
          <button type="button" role="radio" :aria-checked="mode === 'private'" @click="mode = 'private'"
            :class="['inline-flex items-center gap-1 rounded-full px-2.5 py-0.5', mode === 'private' ? 'bg-primary-600 text-white' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800']">
            <CalendarIcon class="h-3.5 w-3.5" aria-hidden="true" />
            {{ t('board.toSchedule') }}
          </button>
        </div>
        <button v-if="mayPinToday && mode !== 'private'" type="button" @click="pinNext = !pinNext" :aria-pressed="pinNext"
          :class="[chip, pinNext ? 'border-amber-600 bg-amber-600 text-white' : 'border-amber-300 text-amber-800 hover:bg-amber-50 dark:border-amber-500/40 dark:text-amber-300 dark:hover:bg-amber-500/10']">
          <MegaphoneIcon class="h-3.5 w-3.5" aria-hidden="true" />
          {{ t('board.pinToggle') }}
        </button>
        <button v-if="boardData.can.report" type="button" @click="startReport"
          :class="[chip, 'border-teal-300 text-teal-800 hover:bg-teal-50 dark:border-teal-500/40 dark:text-teal-200 dark:hover:bg-teal-500/10']">
          <ClipboardDocumentCheckIcon class="h-3.5 w-3.5" aria-hidden="true" />
          {{ t('board.reportButton') }}
        </button>
      </div>
    </form>
    <p v-else class="text-xs text-slate-500">{{ t('messages.offline') }}</p>

    <!-- held down (or right-clicked): what can be done with it, as a sheet -->
    <Teleport to="body">
      <div v-if="menuFor" class="fixed inset-0 z-[105] flex items-end justify-center p-4 sm:items-center" @keydown.esc="menuFor = null">
        <div class="absolute inset-0 bg-slate-900/40" @click="menuFor = null"></div>
        <div role="menu" :aria-label="t('messages.actions')"
          class="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-black/5 dark:bg-slate-800 dark:ring-white/10">
          <p class="line-clamp-3 border-b border-slate-100 px-4 py-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
            <span class="font-semibold text-slate-800 dark:text-slate-100">{{ menuFor.user?.name ?? t('messages.unknownAuthor') }}:</span>
            {{ plainMentions(menuFor.body ?? '') }}
          </p>
          <button v-if="online && mayPin(menuFor)" type="button" role="menuitem" @click="menuAction(togglePin)" :class="menuItem">
            <MegaphoneIcon class="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            {{ menuFor.pinned_until ? t('pins.unpin') : t('board.pinToggle') }}
          </button>
          <button v-if="online && mayEdit(menuFor)" type="button" role="menuitem" @click="menuAction(edit)" :class="menuItem">
            <PencilSquareIcon class="h-5 w-5 text-slate-500" aria-hidden="true" />
            {{ t('messages.edit') }}
          </button>
          <button type="button" role="menuitem" @click="menuAction(copy)" :class="menuItem">
            <ClipboardDocumentIcon class="h-5 w-5 text-slate-500" aria-hidden="true" />
            {{ t('messages.copy') }}
          </button>
          <button v-if="online && mayDelete(menuFor)" type="button" role="menuitem" @click="menuAction(remove)" :class="[menuItem, 'text-danger-700 dark:text-danger-300']">
            <TrashIcon class="h-5 w-5" aria-hidden="true" />
            {{ t('messages.delete') }}
          </button>
        </div>
      </div>
    </Teleport>

  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch, type Component } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowUturnLeftIcon, CalendarIcon, ChatBubbleLeftEllipsisIcon, ChatBubbleLeftRightIcon, CheckIcon, ChevronDownIcon, ChevronUpIcon, ClipboardDocumentCheckIcon, ClipboardDocumentIcon, MegaphoneIcon, NoSymbolIcon, PaperAirplaneIcon, PencilSquareIcon, TrashIcon, UserMinusIcon, UserPlusIcon, UsersIcon } from '@heroicons/vue/20/solid'
import { STATUS_STYLE } from '../utils/statusStyle'
import { t, intlLocale } from '../i18n'
import { addDays, boardDayLabel as dayOfBoard } from '../utils/boardDays'
import { schedulesApi, type ScheduleMessage } from '../api/schedules'
import { boardApi, type BoardRef, type DayBoard, type MentionContext } from '../api/board'
import { apiErrorMessage, isNetworkError } from '../utils/apiError'
import { formatServerDateTime, serverDay } from '../utils/datetime'
import { useAuthStore } from '../stores/auth'
import { useDialogStore } from '../stores/dialog'
import { useToastStore } from '../stores/toast'
import UserAvatar from './common/UserAvatar.vue'
import InactiveBadge from './common/InactiveBadge.vue'
import MentionTextarea from './common/MentionTextarea.vue'
import MessageText from './common/MessageText.vue'
import { plainMentions } from '../utils/mentions'
import PinsCard from './PinsCard.vue'

/**
 * A schedule's message thread: updates, information... Anyone who can see the schedule reads and
 * writes. Authors edit or delete their own for a short while (`editable_until`); staff delete
 * any. A deleted one keeps its place, shown as deleted. "@" mentions someone.
 *
 * A schedule whose type shares a day board (`board`, the shelter): the day's chat. One thread with
 * the day's shared messages and this schedule's own ones (its events and decisions, and what was
 * written for it alone, marked with a lock). What is written goes to everyone on that day, unless
 * "only this schedule" is on; it may be pinned (on top, sent to whoever is confirmed for the day)
 * or, once one's schedule has started, tell how the day went (a report, for everyone). The pins
 * and the day before's reports show on top. Without `scheduleId`: the board alone (the day board
 * page).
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

/** The day board (pins, reports, who is on it, its type and day), when there is one. */
const boardData = ref<DayBoard | null>(null)

/** Messages of both threads: told apart by scope, as their ids may meet. */
const keyOf = (message: ScheduleMessage) => `${message.scope ?? 'schedule'}-${message.id}`
const byTime = (a: ScheduleMessage, b: ScheduleMessage) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id
const isDay = (message: ScheduleMessage) => message.scope === 'day'

const boardDayLabel = computed(() => (boardData.value ? dayOfBoard(boardData.value.date) : ''))
const previousDayLabel = computed(() => (boardData.value ? dayOfBoard(addDays(boardData.value.date, -1)) : ''))
const boardPath = computed(() => (props.board ? `/board/${props.board.type_id}/${props.board.date}` : ''))

/** "Olga, Rui e Pedro veem estas mensagens", or whoever sees the agenda when nobody is on it yet. */
const READERS_SHOWN = 4
const readersLabel = computed(() => {
  const people = boardData.value?.people ?? []
  if (!people.length) return t('board.readersNone')
  const names = people.slice(0, READERS_SHOWN).map(p => (p.id === authStore.user?.id ? t('board.you') : p.name))
  if (people.length > READERS_SHOWN) names.push(t('board.others', { count: people.length - READERS_SHOWN }))
  return t('board.readers', { names: new Intl.ListFormat(intlLocale(), { type: 'conjunction' }).format(names) })
})

/** Writing to the day (the default), to this schedule alone, or telling how the day went. */
const mode = ref<'day' | 'private' | 'report'>('day')
/** The next message goes pinned on top of the day. */
const pinNext = ref(false)
/** A pin is for the people still going: the board's day is today or later. */
const mayPinToday = computed(() => !!boardData.value && boardData.value.date >= boardData.value.today)
const chip = 'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold'
const startReport = () => {
  mode.value = 'report'
  pinNext.value = false
  input.value?.focus()
}
watch(mode, (value) => {
  if (value !== 'day') pinNext.value = false
})

const placeholder = computed(() => {
  const board = boardData.value
  if (!board) return t('messages.placeholder')
  if (mode.value === 'report') return t('board.placeholderReport')
  if (mode.value === 'private') return t('board.placeholderPrivate')
  return t('board.placeholder', { type: board.type.name, date: boardDayLabel.value })
})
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
/** On a day's chat: a message only this schedule's people read (its own thread). */
const isPrivate = (message: ScheduleMessage) => !!boardData.value && (message.scope ?? 'schedule') === 'schedule'
const before = (until: string | null | undefined) => !!until && now.value < new Date(until).getTime()

const mayEdit = (message: ScheduleMessage) => message.can.edit && before(message.editable_until)
// staff: no limit (delete_until null); an author: until the window closes
const mayDelete = (message: ScheduleMessage) => message.can.delete
  && (message.can.delete_until ? before(message.can.delete_until) : true)

// the message whose actions are showing (one at a time)
const selected = ref<string | null>(null)
/** Pin it on top of its day (still to come), or unpin it: a day message, not a report; its author or staff. */
const mayPin = (message: ScheduleMessage) => isDay(message) && !!message.can.pin && message.kind !== 'report' && !message.deleted
  && (!!message.pinned_until || (!!message.date && !!boardData.value && message.date >= boardData.value.today))
const hasActions = (message: ScheduleMessage) => props.online && !message.deleted && (mayEdit(message) || mayDelete(message) || mayPin(message))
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
  // how the day went (a day report)
  report: { icon: ClipboardDocumentCheckIcon, badge: 'bg-teal-100 text-teal-800 dark:bg-teal-500/15 dark:text-teal-200' },
}
const kindStyle = (kind: string) => KIND_STYLE[kind] ?? STATUS_STYLE[kind] ?? { icon: ChatBubbleLeftEllipsisIcon, badge: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100' }

const bubbleClass = (message: ScheduleMessage) => {
  if (message.deleted) return 'border border-dashed border-slate-300 text-slate-400 dark:border-slate-700 dark:text-slate-500'
  // only this schedule's (on a day's chat): outlined, not filled
  if (isPrivate(message)) {
    return isMine(message)
      ? 'border border-primary-500 bg-white text-primary-900 dark:border-primary-400 dark:bg-slate-900 dark:text-primary-100'
      : 'border border-slate-300 bg-white text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100'
  }
  return isMine(message)
    ? 'bg-primary-600 text-white'
    : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
}
/** Its text on a filled colour (mine, shared): mentions shown light. */
const onColor = (message: ScheduleMessage) => isMine(message) && !isPrivate(message) && !message.deleted

// ---- held down (or right-clicked): the message's menu
const LONG_PRESS_MS = 500
/** A finger that moves this far is scrolling, not holding. */
const PRESS_SLOP = 10
const menuFor = ref<ScheduleMessage | null>(null)
const menuItem = 'flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-700/60'
let pressTimer: ReturnType<typeof setTimeout> | null = null
let pressAt: { x: number; y: number } | null = null
/** The tap that ends a long press does not also toggle the actions. */
let pressed = false

const openMenu = (message: ScheduleMessage) => {
  if (message.deleted || isEvent(message)) return
  selected.value = null
  menuFor.value = message
}
const pressEnd = () => {
  if (pressTimer) clearTimeout(pressTimer)
  pressTimer = null
  pressAt = null
}
const pressStart = (event: PointerEvent, message: ScheduleMessage) => {
  // a mouse has its right click (contextmenu)
  if (event.pointerType === 'mouse') return
  pressEnd()
  pressed = false
  pressAt = { x: event.clientX, y: event.clientY }
  pressTimer = setTimeout(() => {
    pressed = true
    pressEnd()
    navigator.vibrate?.(15)
    openMenu(message)
  }, LONG_PRESS_MS)
}
const pressMove = (event: PointerEvent) => {
  if (pressAt && Math.hypot(event.clientX - pressAt.x, event.clientY - pressAt.y) > PRESS_SLOP) pressEnd()
}
const onTap = (message: ScheduleMessage) => {
  if (pressed) {
    pressed = false
    return
  }
  toggle(message)
}
const menuAction = (action: (message: ScheduleMessage) => unknown) => {
  const message = menuFor.value
  menuFor.value = null
  if (message) action(message)
}
const copy = async (message: ScheduleMessage) => {
  try {
    await navigator.clipboard.writeText(plainMentions(message.body ?? ''))
    toast.success(t('messages.copied'))
  } catch {
    toast.error(t('messages.copyFailed'))
  }
}

const time = (value: string) => formatServerDateTime(value, { hour: '2-digit', minute: '2-digit' })
const fullDate = (value: string) => formatServerDateTime(value, { dateStyle: 'full', timeStyle: 'short' })

const replace = (updated: ScheduleMessage) => {
  messages.value = messages.value.map(m => (keyOf(m) === keyOf(updated) ? updated : m))
}

/** Both threads, merged by time; the board (its pins and reports). */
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
      const toDay = !!props.board && (mode.value !== 'private' || !props.scheduleId)
      const posted = toDay
        ? await boardApi.postMessage(props.board!.type_id, props.board!.date, body, { pinned: pinNext.value, report: mode.value === 'report' })
        : { ...(await schedulesApi.postMessage(props.scheduleId!, body)), scope: 'schedule' as const }
      messages.value = [...messages.value, posted]
      if (posted.pinned_until) syncPin(posted)
      mode.value = 'day'
      pinNext.value = false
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

// ---------------------------------------------------------------- pins

// the day before's reports: folded at first
const reportsOpen = ref(false)

/** A pin changed (read, pinned for other days, unpinned): on top here while it covers this day; in the thread, as it is now. */
const syncPin = (pin: ScheduleMessage) => {
  const board = boardData.value
  if (!board) return
  const covers = !!pin.pinned_until && !!pin.date && pin.date <= board.date && pin.pinned_until >= board.date
  const others = board.pins.filter(p => p.id !== pin.id)
  board.pins = covers ? [...others, pin].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.id - b.id) : others
  if (messages.value.some(m => keyOf(m) === keyOf(pin))) replace(pin)
}

/** From a message's actions: pinned on its own day, or unpinned. */
const togglePin = async (message: ScheduleMessage) => {
  selected.value = null
  try {
    const updated = await boardApi.pin(message.schedule_type_id!, message.date!, message.id, message.pinned_until ? null : message.date!)
    syncPin(updated)
    toast.success(updated.pinned_until ? t('pins.pinned') : t('pins.unpinned'))
  } catch (e) {
    toast.error(apiErrorMessage(e, t('pins.saveFailed')))
  }
}

onMounted(load)
watch(() => [props.scheduleId, props.board?.type_id, props.board?.date], () => {
  stopEditing()
  mode.value = 'day'
  reportsOpen.value = false
  load()
})
</script>
