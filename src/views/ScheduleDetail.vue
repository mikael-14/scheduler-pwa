<template>
  <div class="mx-auto max-w-2xl space-y-4">
    <button type="button" @click="goBack"
      class="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
      <ChevronLeftIcon class="h-4 w-4" /> {{ t('schedule.back') }}
    </button>

    <p v-if="loading" class="text-sm text-slate-500">{{ t('schedule.loading') }}</p>
    <p v-else-if="error" class="page-card border-danger-200 bg-danger-50 p-4 text-sm text-danger-700 dark:border-danger-500/30 dark:bg-danger-500/10 dark:text-danger-300">
      {{ error }}
    </p>

    <article v-else-if="schedule"
      class="page-card overflow-hidden border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="h-2" :style="{ backgroundColor: schedule.schedule_type?.color || '#94a3b8' }"></div>
      <div class="space-y-5 px-4 py-6 sm:p-6">
        <p v-if="schedule.offline" class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          {{ t('offline.scheduleSaved') }}
        </p>
        <header>
          <div class="flex items-center justify-between gap-3">
            <p class="min-w-0 text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
              {{ schedule.schedule_type?.name ?? t('calendar.scheduledEvent') }}
            </p>
            <StatusBadge :status="schedule.status" class="shrink-0" />
          </div>
          <!-- editing: the date or the Edit button, always on one row (a long date wraps inside its
               own space); once it started, only its description (the same page with the rest locked) -->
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

        <dl class="grid gap-4 sm:grid-cols-2">
          <div class="sm:col-span-2">
            <dt class="text-xs font-medium text-slate-500 dark:text-slate-400">{{ t('schedule.owner') }}</dt>
            <dd class="mt-1 flex items-center gap-2 text-sm text-slate-900 dark:text-white">
              <UserAvatar v-if="schedule.user" :name="schedule.user.name" :src="schedule.user.avatar_url" />
              <!-- a long name wraps in its own space: the button stays on the row -->
              <span class="min-w-0 flex-1 break-words">{{ schedule.user?.name ?? '—' }}
                <InactiveBadge v-if="schedule.user?.inactive" class="ml-1 align-middle" />
              </span>
              <!-- about the whole schedule: cancel it (before the start), or the owner did not come (after) -->
              <span v-if="online && (schedule.can.cancel || schedule.can.not_shown)" class="flex shrink-0 gap-2 whitespace-nowrap">
                <button v-if="schedule.can.not_shown" type="button" @click="notShown"
                  :class="[SMALL_BUTTON, 'font-medium border border-info-300 text-info-700 hover:bg-info-50 dark:border-info-800 dark:text-info-400 dark:hover:bg-info-950']">
                  <EyeSlashIcon class="h-4 w-4" aria-hidden="true" />
                  {{ t('schedule.markNotShown') }}
                </button>
                <button v-if="schedule.can.cancel" type="button" @click="cancel"
                  :class="[SMALL_BUTTON, 'font-medium', ACTION_BUTTON.cancel]">
                  <MinusCircleIcon class="h-4 w-4" aria-hidden="true" />
                  {{ t('schedule.cancelSchedule') }}
                </button>
              </span>
            </dd>
          </div>
          <div>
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
                class="inline-flex items-center gap-1.5 rounded-full bg-slate-50 py-0.5 pl-0.5 pr-2 text-xs text-slate-400 line-through opacity-75 dark:bg-slate-800/50 dark:text-slate-500">
                <UserAvatar :name="person.name ?? '?'" :src="person.avatar_url" size="h-5 w-5" class="grayscale" />
                {{ person.name ?? '?' }}
                <InactiveBadge v-if="person.inactive" />
              </span>
            </dd>
          </div>
          <div v-if="schedule.description" class="sm:col-span-2">
            <dt class="text-xs font-medium text-slate-500 dark:text-slate-400">{{ t('schedule.description') }}</dt>
            <dd class="mt-1 whitespace-pre-line text-sm text-slate-900 dark:text-white">{{ schedule.description }}</dd>
          </div>
          <div v-if="schedule.internal_note" class="sm:col-span-2">
            <dt class="text-xs font-medium text-slate-500 dark:text-slate-400">{{ t('schedule.internalNote') }}</dt>
            <dd class="mt-1 whitespace-pre-line rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
              {{ schedule.internal_note }}
            </dd>
          </div>
        </dl>

        <!-- a copy in the phone's calendar: only for what is still planned -->
        <AddToCalendar v-if="!schedule.offline && (schedule.status === 'pending' || schedule.status === 'approved')"
          :schedule="schedule" :online="online"
          class="border-t border-slate-100 pt-4 dark:border-slate-800" />

        <!-- approvers: why it cannot be approved yet, right above the buttons it explains; reject /
             approve in two halves, the admin panel's status colours and icons (utils/statusStyle).
             The other actions sit where they belong: Edit by the date, Join in the participants,
             Cancel / did not show by the owner. Every action needs the server. -->
        <div v-if="schedule.can.approve" class="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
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
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CheckCircleIcon, ChevronLeftIcon, ClockIcon, ExclamationTriangleIcon, EyeSlashIcon, MinusCircleIcon, PencilSquareIcon, UserMinusIcon, UserPlusIcon, XCircleIcon, XMarkIcon } from '@heroicons/vue/20/solid'
import { slotPeople } from '../utils/slots'
import { ACTION_BUTTON } from '../utils/statusStyle'
import { t } from '../i18n'
import { schedulesApi, type Schedule, type ScheduleParticipant } from '../api/schedules'
import { apiErrorMessage, isNetworkError } from '../utils/apiError'
import { formatPeriod } from '../utils/datetime'
import { useToastStore } from '../stores/toast'
import { useDialogStore } from '../stores/dialog'
import { useConnectionStore } from '../stores/connection'
import { useAuthStore } from '../stores/auth'
import StatusBadge from '../components/common/StatusBadge.vue'
import ApprovalProblem from '../components/common/ApprovalProblem.vue'
import UserAvatar from '../components/common/UserAvatar.vue'
import InactiveBadge from '../components/common/InactiveBadge.vue'
import AddToCalendar from '../components/common/AddToCalendar.vue'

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
const canEdit = computed(() => !!(schedule.value?.can.update || schedule.value?.can.update_description))
const editLabel = computed(() => (schedule.value?.can.update ? t('schedule.edit') : t('schedule.editDescription')))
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
  loading.value = true
  error.value = null
  try {
    schedule.value = await schedulesApi.fetchSchedule(route.params.id as string)
  } catch (e) {
    error.value = apiErrorMessage(e, t('schedule.loadFailed'))
  } finally {
    loading.value = false
  }
}

const goBack = () => (window.history.length > 1 ? router.back() : router.push({ name: 'Calendar' }))

const cancel = () => dialog.confirm({
  title: t('schedule.cancelTitle'),
  message: t('schedule.cancelBody'),
  tone: 'warning',
  confirmLabel: t('schedule.cancelSchedule'),
  cancelLabel: t('schedule.keep'),
  onConfirm: async () => {
    try {
      schedule.value = await schedulesApi.cancelSchedule(schedule.value!.id)
      toast.success(t('schedule.cancelled'))
    } catch (e) {
      toast.error(apiErrorMessage(e, t('schedule.saveFailed')))
      if (isNetworkError(e)) throw e // keep the dialog open to retry
    }
  },
})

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
    onConfirm: async (text) => {
      try {
        schedule.value = await schedulesApi.markNotShown(current.id, text)
        toast.success(t('schedule.markedNotShown'))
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

/** Same dialog as the Approvals screen: an optional message for the internal note. */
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
    onConfirm: async (text) => {
      try {
        await (approve ? schedulesApi.approve(current.id, text) : schedulesApi.reject(current.id, text))
        toast.success(t(approve ? 'approvals.approved' : 'approvals.rejected'))
      } catch (e) {
        toast.error(apiErrorMessage(e, t('approvals.decisionFailed')))
        if (isNetworkError(e)) throw e
      }
      await load()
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
    } catch (e) {
      toast.error(apiErrorMessage(e, t('schedule.saveFailed')))
      if (isNetworkError(e)) throw e
      await load()
    }
  },
})

const leave = () => dialog.confirm({
  title: t('schedule.leaveTitle'),
  message: t('schedule.leaveBody'),
  tone: 'warning',
  confirmLabel: t('schedule.leave'),
  cancelLabel: t('schedule.keep'),
  onConfirm: async () => {
    try {
      schedule.value = await schedulesApi.leave(schedule.value!.id)
      toast.success(t('schedule.left'))
    } catch (e) {
      toast.error(apiErrorMessage(e, t('schedule.saveFailed')))
      if (isNetworkError(e)) throw e
      await load()
    }
  },
})

onMounted(load)
watch(() => route.params.id, (id) => id && load())
</script>
