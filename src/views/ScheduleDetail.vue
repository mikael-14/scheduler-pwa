<template>
  <div class="mx-auto max-w-2xl space-y-4">
    <div class="flex items-center justify-between gap-3">
      <button type="button" @click="goBack"
        class="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
        <ChevronLeftIcon class="h-4 w-4" /> {{ t('schedule.back') }}
      </button>
      <!-- a type that shares a day board: that day's whole board -->
      <RouterLink v-if="schedule?.day_board" :to="`/board/${schedule.day_board.type_id}/${schedule.day_board.date}`"
        class="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-900 dark:text-teal-300 dark:hover:text-teal-100">
        <ChatBubbleLeftRightIcon class="h-4 w-4" aria-hidden="true" />
        {{ t('board.open') }}
      </RouterLink>
    </div>

    <p v-if="loading" class="text-sm text-slate-500">{{ t('schedule.loading') }}</p>
    <p v-else-if="error" class="page-card border-danger-200 bg-danger-50 p-4 text-sm text-danger-700 dark:border-danger-500/30 dark:bg-danger-500/10 dark:text-danger-300">
      {{ error }}
    </p>

    <article v-else-if="schedule"
      class="page-card overflow-hidden border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="h-2" :style="{ backgroundColor: schedule.schedule_type?.color || '#94a3b8' }"></div>
      <div class="space-y-4 px-4 py-4 sm:space-y-5 sm:p-6">
        <p v-if="schedule.offline" class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          {{ t('offline.scheduleSaved') }}
        </p>
        <header>
          <div class="flex items-center justify-between gap-3">
            <p class="min-w-0 text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
              {{ schedule.schedule_type?.name ?? t('calendar.scheduledEvent') }}
            </p>
            <!-- whoever may change its status (can.statuses): the badge opens the choices -->
            <button v-if="online && statusChoices.length" type="button" @click="statusSheetOpen = true"
              :aria-label="t('statusSheet.change')" :title="t('statusSheet.change')" aria-haspopup="dialog"
              class="-m-1 inline-flex shrink-0 items-center gap-0.5 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300">
              <StatusBadge :status="schedule.status" />
              <ChevronDownIcon class="h-4 w-4" aria-hidden="true" />
            </button>
            <StatusBadge v-else :status="schedule.status" class="shrink-0" />
          </div>
          <!-- editing: the date or the Edit button, always on one row (a long date wraps inside its
               own space); once it started, staff change only the internal note (the rest locked) -->
          <div class="mt-1 flex items-center justify-between gap-3">
            <h1 class="min-w-0 text-xl font-bold text-slate-900 dark:text-white">
              <button v-if="online && canEdit" type="button" @click="edit" :title="editLabel"
                class="-ml-1 rounded-lg px-1 text-left hover:bg-slate-100 dark:hover:bg-slate-800">{{ period }}</button>
              <template v-else>{{ period }}</template>
            </h1>
            <button v-if="online && canEdit" type="button" @click="edit" :aria-label="editLabel" :title="editLabel"
              :class="[SMALL_BUTTON, OUTLINE_BUTTON, 'shrink-0 whitespace-nowrap']">
              <PencilSquareIcon class="h-4 w-4" aria-hidden="true" />
              {{ t('schedule.edit') }}
            </button>
          </div>
        </header>
        <!-- waiting for someone who may go alone (an Experiente): for everyone; who can go is asked to join -->
        <div v-if="schedule.needs_independent" class="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <ExclamationTriangleIcon class="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p class="font-semibold">{{ t('schedule.needsIndependent') }}</p>
            <p class="mt-0.5">{{ authStore.can('independent_schedule') ? t('schedule.needsIndependentJoin') : t('schedule.needsIndependentHelp') }}</p>
          </div>
        </div>
        <!-- booked on a slot (shift): how many people it has / takes, and its comment -->
        <div v-if="schedule.slot" class="flex items-start gap-2 rounded-xl border border-info-200 bg-info-50 p-3 text-sm text-info-800 dark:border-info-500/30 dark:bg-info-500/10 dark:text-info-300">
          <ClockIcon class="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p class="font-semibold">
              {{ t('slots.slot') }} · {{ slotPeople(schedule.slot.people, schedule.slot.capacity) }}
              <span v-if="schedule.slot.capacity !== null && schedule.slot.people >= schedule.slot.capacity"> · {{ t('slots.full') }}</span>
            </p>
            <p v-if="schedule.slot.comment" class="mt-0.5 whitespace-pre-line">{{ schedule.slot.comment }}</p>
          </div>
        </div>

        <dl class="grid gap-3 sm:grid-cols-2 sm:gap-4">
          <div class="sm:col-span-2">
            <dt class="text-xs font-medium text-slate-500 dark:text-slate-400">{{ t('schedule.owner') }}</dt>
            <dd class="mt-1 flex items-center gap-2 text-sm text-slate-900 dark:text-white">
              <UserAvatar v-if="schedule.user" :name="schedule.user.name" :src="schedule.user.avatar_url" />
              <!-- a long name wraps in its own space: the button stays on the row -->
              <span class="min-w-0 flex-1 break-words">{{ schedule.user?.name ?? '—' }}
                <InactiveBadge v-if="schedule.user?.inactive" class="ml-1 align-middle" />
              </span>
              <!-- about the whole schedule: cancel it (before the start), or the owner did not come (after) -->
              <span v-if="online && (schedule.can.cancel || schedule.can.not_shown || schedule.can.reopen)" class="flex shrink-0 gap-2 whitespace-nowrap">
                <button v-if="schedule.can.not_shown" type="button" @click="notShown"
                  :class="[SMALL_BUTTON, 'font-medium border border-info-300 text-info-700 hover:bg-info-50 dark:border-info-800 dark:text-info-400 dark:hover:bg-info-950']">
                  <EyeSlashIcon class="h-4 w-4" aria-hidden="true" />
                  {{ t('schedule.markNotShown') }}
                </button>
                <button v-if="schedule.can.cancel" type="button" @click="cancel"
                  :class="[SMALL_BUTTON, 'font-medium', ACTION_BUTTON.cancel]">
                  <MinusCircleIcon class="h-4 w-4" aria-hidden="true" />
                  <span class="sm:hidden">{{ t('schedule.cancelShort') }}</span>
                  <span class="hidden sm:inline">{{ t('schedule.cancelSchedule') }}</span>
                </button>
                <!-- my cancelled schedule, before it starts: back on, pending again -->
                <button v-if="schedule.can.reopen" type="button" @click="reopen"
                  :class="[SMALL_BUTTON, 'font-medium border border-primary-300 text-primary-700 hover:bg-primary-50 dark:border-primary-800 dark:text-primary-400 dark:hover:bg-primary-950']">
                  <ArrowUturnLeftIcon class="h-4 w-4" aria-hidden="true" />
                  {{ t('schedule.reopen') }}
                </button>
              </span>
            </dd>
          </div>
          <!-- nobody going and nothing to do about it: no row saying so -->
          <div v-if="schedule.schedule_users.length || (online && (schedule.can.join || schedule.can.leave))">
            <dt class="text-xs font-medium text-slate-500 dark:text-slate-400">{{ t('schedule.participants') }}</dt>
            <dd class="mt-1 flex flex-wrap gap-1.5">
              <span v-for="participant in schedule.schedule_users" :key="participant.user_id"
                class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-0.5 pl-0.5 pr-2 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <UserAvatar :name="participant.name ?? '?'" :src="participant.avatar_url" size="h-5 w-5" />
                {{ participant.name ?? '?' }}
                <InactiveBadge v-if="participant.inactive" />
                <StatusBadge v-if="participant.status" :status="participant.status" compact />
                <!-- the owner, once it started: this person did not come -->
                <button v-if="participant.can_mark_not_shown && online" type="button" @click="participantNotShown(participant)"
                  :aria-label="t('schedule.markNotShownFor', { name: participant.name ?? '?' })" :title="t('schedule.markNotShown')"
                  class="-mr-1 rounded-full p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-slate-700 dark:hover:text-white">
                  <EyeSlashIcon class="h-3.5 w-3.5" />
                </button>
                <!-- my own chip: cancel my attendance -->
                <button v-if="schedule.can.leave && online && participant.user_id === authStore.user?.id" type="button" @click="leave"
                  :aria-label="t('schedule.leave')" :title="t('schedule.leave')"
                  class="-mr-1 rounded-full p-0.5 text-slate-500 hover:bg-danger-100 hover:text-danger-700 dark:hover:bg-danger-500/20 dark:hover:text-danger-300">
                  <XMarkIcon class="h-3.5 w-3.5" />
                </button>
              </span>
              <!-- taking part: a chip at the end of the list, where I will appear -->
              <button v-if="schedule.can.join && online" type="button" @click="join"
                :class="[SMALL_BUTTON, 'font-semibold bg-primary-600 text-white shadow-sm hover:bg-primary-500']">
                <UserPlusIcon class="h-4 w-4" aria-hidden="true" />
                {{ iCancelled ? t('schedule.joinAgain') : t('schedule.join') }}
              </button>
              <!-- may leave but not listed (should not happen): still a way out -->
              <button v-else-if="schedule.can.leave && online && !amListed" type="button" @click="leave"
                :class="[SMALL_BUTTON, OUTLINE_BUTTON]">
                <UserMinusIcon class="h-4 w-4" aria-hidden="true" />
                {{ t('schedule.leave') }}
              </button>
              <span v-if="!schedule.schedule_users.length && !(schedule.can.join && online)" class="text-sm text-slate-500">—</span>
            </dd>
          </div>
          <!-- who cancelled their attendance: shown, greyed out, never counted -->
          <div v-if="schedule.cancelled_users?.length">
            <dt class="text-xs font-medium text-slate-500 dark:text-slate-400">{{ t('schedule.cancelledParticipants') }}</dt>
            <dd class="mt-1 flex flex-wrap gap-1.5">
              <span v-for="person in schedule.cancelled_users" :key="person.user_id"
                :title="person.back_when_approved ? t('schedule.backWhenApproved') : undefined"
                class="inline-flex items-center gap-1.5 rounded-full bg-slate-50 py-0.5 pl-0.5 pr-2 text-xs text-slate-400 line-through opacity-75 dark:bg-slate-800/50 dark:text-slate-500">
                <UserAvatar :name="person.name ?? '?'" :src="person.avatar_url" size="h-5 w-5" class="grayscale" />
                {{ person.name ?? '?' }}
                <ClockIcon v-if="person.back_when_approved" class="h-3.5 w-3.5" aria-hidden="true" />
                <InactiveBadge v-if="person.inactive" />
              </span>
            </dd>
            <!-- taken off when it went back to pending: put back on by themselves once approved -->
            <dd v-if="schedule.cancelled_users.some(p => p.back_when_approved)"
              class="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <ClockIcon class="h-3.5 w-3.5" aria-hidden="true" />
              {{ t('schedule.backWhenApproved') }}
            </dd>
          </div>
          <div v-if="schedule.description" class="sm:col-span-2">
            <dt class="text-xs font-medium text-slate-500 dark:text-slate-400">{{ t('schedule.description') }}</dt>
            <!-- a long one: three lines, the rest on request -->
            <dd :class="['mt-1 whitespace-pre-line text-sm text-slate-900 dark:text-white', isLong(schedule.description) && !expanded.description ? 'line-clamp-3' : '']">{{ schedule.description }}</dd>
            <dd v-if="isLong(schedule.description)">
              <button type="button" @click="expanded.description = !expanded.description" :aria-expanded="expanded.description"
                class="text-xs font-medium text-primary-700 hover:underline dark:text-primary-400">
                {{ expanded.description ? t('schedule.showLess') : t('schedule.showMore') }}
              </button>
            </dd>
            <dd v-if="descriptionByline" class="mt-1 text-xs text-slate-500 dark:text-slate-400">{{ descriptionByline }}</dd>
          </div>
          <div v-if="schedule.internal_note" class="sm:col-span-2">
            <dt class="text-xs font-medium text-slate-500 dark:text-slate-400">{{ t('schedule.internalNote') }}</dt>
            <dd class="mt-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
              <p :class="['whitespace-pre-line', isLong(schedule.internal_note) && !expanded.note ? 'line-clamp-3' : '']">{{ schedule.internal_note }}</p>
              <button v-if="isLong(schedule.internal_note)" type="button" @click="expanded.note = !expanded.note" :aria-expanded="expanded.note"
                class="mt-1 text-xs font-medium text-primary-700 hover:underline dark:text-primary-400">
                {{ expanded.note ? t('schedule.showLess') : t('schedule.showMore') }}
              </button>
            </dd>
          </div>
        </dl>


        <!-- approvers: why it cannot be approved yet, right above the buttons it explains; reject /
             approve in two halves, the admin panel's status colours and icons (utils/statusStyle).
             The other actions sit where they belong: Edit by the date, Join in the participants,
             Cancel / did not show by the owner. Every action needs the server. -->
        <div v-if="schedule.can.approve" class="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800 sm:pt-4">
          <ApprovalProblem :problem="schedule.approval_problem" />
          <div v-if="online" class="grid grid-cols-2 gap-2">
            <button type="button" @click="decide('reject')"
              :class="[SMALL_BUTTON, 'justify-center font-semibold', ACTION_BUTTON.reject]">
              <XCircleIcon class="h-4 w-4" aria-hidden="true" />
              {{ t('approvals.reject') }}
            </button>
            <button type="button" @click="decide('approve')" :disabled="!!schedule.approval_problem"
              :title="schedule.approval_problem ?? undefined"
              :class="[SMALL_BUTTON, 'justify-center font-semibold disabled:opacity-50', ACTION_BUTTON.approve]">
              <CheckCircleIcon class="h-4 w-4" aria-hidden="true" />
              {{ t('approvals.approve') }}
            </button>
          </div>
        </div>

        <!-- the message thread: updates, information... (not on the copy saved on the device) -->
        <ScheduleMessages v-if="!schedule.offline" ref="thread" :schedule-id="schedule.id" :board="schedule.day_board ?? null" :online="online"
          class="border-t border-slate-100 pt-3 dark:border-slate-800 sm:pt-4" />

        <!-- a copy in the phone's calendar: only for what is still planned; after the messages,
             as it is used once -->
        <AddToCalendar v-if="!schedule.offline && (schedule.status === 'pending' || schedule.status === 'approved')"
          :schedule="schedule" :online="online"
          class="border-t border-slate-100 pt-3 dark:border-slate-800 sm:pt-4" />
      </div>
    </article>

    <StatusSheet v-if="schedule" :open="statusSheetOpen" :current="schedule.status" :choices="statusChoices"
      :reopening="schedule.can.reopen" @choose="chooseStatus" @close="statusSheetOpen = false" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ArrowUturnLeftIcon, ChatBubbleLeftRightIcon, CheckCircleIcon, ChevronDownIcon, ChevronLeftIcon, ClockIcon, ExclamationTriangleIcon, EyeSlashIcon, MinusCircleIcon, PencilSquareIcon, UserMinusIcon, UserPlusIcon, XCircleIcon, XMarkIcon } from '@heroicons/vue/20/solid'
import { slotPeople } from '../utils/slots'
import { ACTION_BUTTON } from '../utils/statusStyle'
import { t } from '../i18n'
import { schedulesApi, type Schedule, type ScheduleParticipant } from '../api/schedules'
import { apiErrorMessage, isNetworkError } from '../utils/apiError'
import { formatPeriod, formatServerDateTime } from '../utils/datetime'
import { useToastStore } from '../stores/toast'
import { useDialogStore } from '../stores/dialog'
import { useConnectionStore } from '../stores/connection'
import { useAuthStore } from '../stores/auth'
import StatusBadge from '../components/common/StatusBadge.vue'
import ApprovalProblem from '../components/common/ApprovalProblem.vue'
import UserAvatar from '../components/common/UserAvatar.vue'
import InactiveBadge from '../components/common/InactiveBadge.vue'
import AddToCalendar from '../components/common/AddToCalendar.vue'
import StatusSheet from '../components/common/StatusSheet.vue'
import ScheduleMessages from '../components/ScheduleMessages.vue'

const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const dialog = useDialogStore()
const connection = useConnectionStore()

const schedule = ref<Schedule | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

const period = computed(() => schedule.value
  ? formatPeriod(schedule.value.start, schedule.value.end, schedule.value.all_day, t('approvals.allDay'))
  : '')
// every action needs the server: none on the saved copy, none without a connection
// once it started the description is fixed: staff still change the internal note (can.update_note);
// the status changes from its badge (the status sheet), not in the edit form
const canEdit = computed(() => !!(schedule.value?.can.update || schedule.value?.can.update_note))
// the statuses it may go to (can.statuses, without the one it has): the badge opens them
const statusChoices = computed(() => (schedule.value?.can.statuses ?? []).filter(s => s !== schedule.value?.status))
const statusSheetOpen = ref(false)
const editLabel = computed(() => t('schedule.edit'))
// who wrote the description, and when
const descriptionByline = computed(() => {
  const by = schedule.value?.description_by
  if (!by) return ''
  const at = schedule.value?.description_at
  return at
    ? t('schedule.descriptionByAt', { name: by.name, date: formatServerDateTime(at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })
    : t('schedule.descriptionBy', { name: by.name })
})
// a long description / internal note shows three lines until opened (more than three lines, or
// longer than three lines of a phone would hold)
const isLong = (text: string | null | undefined) => !!text && (text.split('\n').length > 3 || text.length > 160)
const expanded = reactive({ description: false, note: false })
// the message thread: fetched again (quietly) after an action that leaves a line in it, a
// decision with "publish" ticked (with or without a message), joining, leaving, reopening
const thread = ref<InstanceType<typeof ScheduleMessages> | null>(null)
const refreshThread = () => thread.value?.refresh()
const edit = () => router.push({ name: 'ScheduleEdit', params: { id: schedule.value!.id } })
// my chip is in the participants list (it carries the leave ✕)
const amListed = computed(() => !!schedule.value?.schedule_users.some(p => p.user_id === authStore.user?.id))
// compact buttons: as wide as their label
const SMALL_BUTTON = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm'
const OUTLINE_BUTTON = 'font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
const online = computed(() => !schedule.value?.offline && connection.status !== 'offline')
// the signed-in user cancelled their attendance (they can join again before it starts)
const authStore = useAuthStore()
const iCancelled = computed(() => !!schedule.value?.cancelled_users?.some(p => p.user_id === authStore.user?.id))

const load = async () => {
  // reloading the schedule already showing (after an action): it stays on screen meanwhile
  const first = !schedule.value || String(schedule.value.id) !== String(route.params.id)
  if (first) loading.value = true
  error.value = null
  try {
    schedule.value = await schedulesApi.fetchSchedule(route.params.id as string)
  } catch (e) {
    if (first) error.value = apiErrorMessage(e, t('schedule.loadFailed'))
    else toast.error(apiErrorMessage(e, t('schedule.loadFailed')))
  } finally {
    loading.value = false
  }
}

const goBack = () => (window.history.length > 1 ? router.back() : router.push({ name: 'Calendar' }))

/**
 * With people on it, cancelling only takes its owner off: the system hands it over to the first
 * to join (`hand_over_to`), without naming them here. The same when an admin does it; to cancel
 * it for everyone, an admin picks Cancelled from its status badge (chooseStatus).
 */
const cancel = () => {
  const current = schedule.value!
  const mine = current.user_id === authStore.user?.id
  const owner = current.user?.name ?? ''

  const run = async (text = '') => {
    try {
      schedule.value = await schedulesApi.cancelSchedule(current.id, 'admin', false, text || undefined)
      toast.success(schedule.value.user_id === current.user_id
        ? t('schedule.cancelled')
        : mine ? t('schedule.cancelledMine') : t('schedule.cancelledOwner', { owner }))
      refreshThread() // its message, or the decision as a line
    } catch (e) {
      toast.error(apiErrorMessage(e, t('schedule.saveFailed')))
      if (isNetworkError(e)) throw e // keep the dialog open to retry
    }
  }

  const options = current.hand_over_to
    ? {
        title: mine ? t('schedule.cancelMineTitle') : t('schedule.cancelOwnerTitle', { owner }),
        message: mine ? t('schedule.cancelMineBody') : t('schedule.cancelOwnerBody', { owner }),
        tone: 'warning' as const,
        confirmLabel: mine ? t('schedule.cancelMine') : t('schedule.cancelOwner', { owner }),
        cancelLabel: t('schedule.keep'),
        onConfirm: run,
      }
    : {
        title: t('schedule.cancelTitle'),
        message: t('schedule.cancelBody'),
        tone: 'warning' as const,
        confirmLabel: t('schedule.cancelSchedule'),
        cancelLabel: t('schedule.keep'),
        onConfirm: run,
      }

  // its owner may say why, posted in its messages; someone else (a manager) just confirms
  return mine
    ? dialog.prompt({ ...options, field: { label: t('schedule.cancelMessage'), help: t('schedule.cancelMessageHelp'), maxLength: 2000, rows: 3 } })
    : dialog.confirm({ ...options, onConfirm: () => run() })
}

/** Admins, once it started: the owner did not come. Optional message, as when deciding. */
const notShown = () => {
  const current = schedule.value!

  dialog.prompt({
    title: t('schedule.notShownTitle'),
    message: `${current.user?.name ?? ''} · ${current.schedule_type?.name ?? ''} · ${period.value}`,
    tone: 'warning',
    confirmLabel: t('schedule.markNotShown'),
    cancelLabel: t('approvals.cancel'),
    field: { label: t('approvals.message'), help: t('approvals.messageHelp'), maxLength: 1000, rows: 3 },
    check: { label: t('approvals.postMessage'), help: t('approvals.postMessageHelp'), value: true },
    onConfirm: async (text, post) => {
      try {
        schedule.value = await schedulesApi.markNotShown(current.id, text, post)
        toast.success(t('schedule.markedNotShown'))
        if (post) refreshThread()
      } catch (e) {
        toast.error(apiErrorMessage(e, t('schedule.saveFailed')))
        if (isNetworkError(e)) throw e
        await load()
      }
    },
  })
}

/** The owner, once it started: one of the participants did not come. */
const participantNotShown = (participant: ScheduleParticipant) => dialog.confirm({
  title: t('schedule.participantNotShownTitle', { name: participant.name ?? '?' }),
  message: `${schedule.value?.schedule_type?.name ?? ''} · ${period.value}`,
  tone: 'warning',
  confirmLabel: t('schedule.markNotShown'),
  cancelLabel: t('approvals.cancel'),
  onConfirm: async () => {
    try {
      schedule.value = await schedulesApi.markParticipantNotShown(schedule.value!.id, participant.user_id)
      toast.success(t('schedule.markedNotShown'))
    } catch (e) {
      toast.error(apiErrorMessage(e, t('schedule.saveFailed')))
      if (isNetworkError(e)) throw e
      await load()
    }
  },
})

/** Same dialog as the Approvals screen: an optional message for the internal note (and its messages). */
const decide = (action: 'approve' | 'reject') => {
  const approve = action === 'approve'
  const current = schedule.value!

  dialog.prompt({
    title: t(approve ? 'approvals.approveTitle' : 'approvals.rejectTitle'),
    message: `${current.user?.name ?? ''} · ${current.schedule_type?.name ?? ''} · ${period.value}`,
    tone: approve ? 'success' : 'danger',
    confirmLabel: t(approve ? 'approvals.approve' : 'approvals.reject'),
    cancelLabel: t('approvals.cancel'),
    field: { label: t('approvals.message'), help: t('approvals.messageHelp'), maxLength: 1000, rows: 3 },
    check: { label: t('approvals.postMessage'), help: t('approvals.postMessageHelp'), value: true },
    onConfirm: async (text, post) => {
      try {
        await (approve ? schedulesApi.approve(current.id, text, post) : schedulesApi.reject(current.id, text, post))
        toast.success(t(approve ? 'approvals.approved' : 'approvals.rejected'))
      } catch (e) {
        toast.error(apiErrorMessage(e, t('approvals.decisionFailed')))
        if (isNetworkError(e)) throw e
      }
      await load()
      if (post) refreshThread()
    },
  })
}

/**
 * A status from the sheet. Its owner's cancelled schedule back to pending is reopening it, and
 * "did not show" has its own dialog; any other goes as a status change with an optional message
 * (the internal note, and its messages), as deciding does. Cancelled this way is for everyone.
 */
const chooseStatus = (status: string) => {
  statusSheetOpen.value = false
  const current = schedule.value!

  if (status === 'pending' && current.can.reopen) return reopen()
  if (status === 'not_shown' && current.can.not_shown) return notShown()

  const label = t(`status.${status}`)
  const tone = status === 'approved' ? 'success' : status === 'pending' ? 'warning' : status === 'not_shown' ? 'info' : 'danger'

  dialog.prompt({
    title: t('statusSheet.confirmTitle', { status: label }),
    message: `${current.user?.name ?? ''} · ${current.schedule_type?.name ?? ''} · ${period.value}\n${t(`statusSheet.to.${status}`)}`,
    tone,
    confirmLabel: t('statusSheet.confirm', { status: label }),
    cancelLabel: t('approvals.cancel'),
    field: { label: t('approvals.message'), help: t('approvals.messageHelp'), maxLength: 1000, rows: 3 },
    check: { label: t('approvals.postMessage'), help: t('approvals.postMessageHelp'), value: true },
    onConfirm: async (text, post) => {
      try {
        schedule.value = await schedulesApi.changeStatus(current.id, status as Schedule['status'], text?.trim() || undefined, post)
        toast.success(t('statusSheet.changed', { status: label }))
        if (post) refreshThread()
      } catch (e) {
        toast.error(apiErrorMessage(e, t('schedule.saveFailed')))
        if (isNetworkError(e)) throw e
        await load()
      }
    },
  })
}

const join = () => dialog.confirm({
  title: iCancelled.value ? t('schedule.joinAgainTitle') : t('schedule.joinTitle'),
  message: t('schedule.joinBody'),
  tone: 'info',
  confirmLabel: iCancelled.value ? t('schedule.joinAgain') : t('schedule.join'),
  onConfirm: async () => {
    try {
      schedule.value = await schedulesApi.join(schedule.value!.id)
      toast.success(t('schedule.joined'))
      refreshThread() // "joined"
    } catch (e) {
      toast.error(apiErrorMessage(e, t('schedule.saveFailed')))
      if (isNetworkError(e)) throw e
      await load()
    }
  },
})

// my cancelled schedule back on: pending again, waiting for approval; the people cancelled with
// it are told they can join again (with the message, if any)
const reopen = () => dialog.prompt({
  title: t('schedule.reopenTitle'),
  message: t('schedule.reopenBody'),
  tone: 'info',
  confirmLabel: t('schedule.reopen'),
  cancelLabel: t('schedule.notNow'),
  field: { label: t('schedule.cancelMessage'), help: t('schedule.reopenMessageHelp'), maxLength: 2000, rows: 3 },
  onConfirm: async (text) => {
    try {
      schedule.value = await schedulesApi.reopen(schedule.value!.id, text)
      toast.success(t('schedule.reopened'))
      refreshThread()
    } catch (e) {
      toast.error(apiErrorMessage(e, t('schedule.saveFailed')))
      if (isNetworkError(e)) throw e
      await load()
    }
  },
})

// may say why: posted in its messages, and quoted in the notice the others get
const leave = () => dialog.prompt({
  title: t('schedule.leaveTitle'),
  message: t('schedule.leaveBody'),
  tone: 'warning',
  confirmLabel: t('schedule.leave'),
  cancelLabel: t('schedule.keep'),
  field: { label: t('schedule.cancelMessage'), help: t('schedule.cancelMessageHelp'), maxLength: 2000, rows: 3 },
  onConfirm: async (text) => {
    try {
      schedule.value = await schedulesApi.leave(schedule.value!.id, text)
      toast.success(t('schedule.left'))
      refreshThread()
    } catch (e) {
      toast.error(apiErrorMessage(e, t('schedule.saveFailed')))
      if (isNetworkError(e)) throw e
      await load()
    }
  },
})

onMounted(load)
watch(() => route.params.id, (id) => {
  if (!id) return
  // another schedule: its long texts start closed
  expanded.description = false
  expanded.note = false
  load()
})
</script>
