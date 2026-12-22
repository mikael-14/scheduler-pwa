<template>
  <div class="mx-auto max-w-3xl space-y-4 sm:p-6">
    <div class="flex items-start justify-between gap-3">
      <div>
        <h2 class="text-xl font-semibold">{{ t('approvals.title') }}</h2>
        <p class="text-sm text-slate-500 dark:text-slate-400">{{ t('approvals.subtitle') }}</p>
      </div>
      <div class="flex shrink-0 items-center gap-3">
        <button type="button" @click="load" :disabled="loading"
          class="text-sm font-medium text-primary-600 hover:text-primary-500 disabled:opacity-50 dark:text-primary-400">
          {{ t('approvals.refresh') }}
        </button>
        <ApprovalFilters v-model="types" :types="overview?.types ?? []" />
      </div>
    </div>

    <p v-if="loading && !overview" class="text-sm text-slate-500">{{ t('approvals.loading') }}</p>
    <p v-else-if="error" class="text-sm text-danger-600">{{ error }}</p>

    <template v-if="overview">
      <!-- pending schedules that already started: only when there are any -->
      <section v-if="overview.past.length" class="space-y-3">
        <div class="flex items-center gap-3">
          <h3 class="shrink-0 text-sm font-semibold text-danger-700 dark:text-danger-400">{{ t('approvals.past') }}</h3>
          <span class="h-px flex-1 bg-danger-200 dark:bg-danger-900"></span>
          <span class="shrink-0 text-sm font-semibold text-danger-700 dark:text-danger-400">{{ overview.past.length }}</span>
        </div>
        <div v-for="group in pastGroups" :key="group.type?.id ?? 0" class="space-y-2">
          <div v-if="group.type" class="flex items-center gap-2 pl-1">
            <span class="h-2.5 w-2.5 shrink-0 rounded-full" :style="{ backgroundColor: group.type.color || '#94a3b8' }"></span>
            <span class="shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">{{ group.type.name }}</span>
            <span class="h-px flex-1 border-t border-dashed border-slate-200 dark:border-slate-700"></span>
          </div>
          <ul class="space-y-3">
            <ApprovalCard v-for="item in group.pending" :key="item.id" :item="item" :when="period(item)"
              :linked="canViewDetails" :offline="offline"
              @open="open(item.id)" @cancel="confirmCancel(item)" @decide="(action) => openDialog(item, action)" />
          </ul>
        </div>
      </section>

      <!-- each day: what is already approved on it (red when nothing), its slots and what waits -->
      <section v-for="(day, index) in overview.days" :key="day.date" class="space-y-3">
        <div class="flex items-center gap-3">
          <h3 class="shrink-0 text-sm font-semibold text-slate-900 dark:text-white">{{ dayLabel(day.date, index) }}</h3>
          <span class="h-px flex-1 bg-slate-200 dark:bg-slate-700"></span>
          <span class="flex shrink-0 items-center gap-3 text-sm font-semibold"
            :title="t('approvals.approvedCount', { schedules: day.approved.schedules, people: day.approved.people })">
            <span :class="['inline-flex items-center gap-1', countClass(day.approved.schedules)]">
              <CalendarDaysIcon class="h-4 w-4" aria-hidden="true" />{{ day.approved.schedules }}
            </span>
            <span :class="['inline-flex items-center gap-1', countClass(day.approved.people)]">
              <UsersIcon class="h-4 w-4" aria-hidden="true" />{{ day.approved.people }}
            </span>
          </span>
        </div>

        <!-- one block per type when several are shown (a type line with its own counts), else the day as is -->
        <div v-for="group in dayGroups(day)" :key="group.type?.id ?? 0" class="space-y-2">
          <div v-if="group.type" class="flex items-center gap-2 pl-1">
            <span class="h-2.5 w-2.5 shrink-0 rounded-full" :style="{ backgroundColor: group.type.color || '#94a3b8' }"></span>
            <span class="shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">{{ group.type.name }}</span>
            <span class="h-px flex-1 border-t border-dashed border-slate-200 dark:border-slate-700"></span>
            <span v-if="group.approved" class="flex shrink-0 items-center gap-2.5 text-xs font-semibold"
              :title="t('approvals.approvedCount', { schedules: group.approved.schedules, people: group.approved.people })">
              <span :class="['inline-flex items-center gap-1', countClass(group.approved.schedules)]">
                <CalendarDaysIcon class="h-3.5 w-3.5" aria-hidden="true" />{{ group.approved.schedules }}
              </span>
              <span :class="['inline-flex items-center gap-1', countClass(group.approved.people)]">
                <UsersIcon class="h-3.5 w-3.5" aria-hidden="true" />{{ group.approved.people }}
              </span>
            </span>
          </div>

          <!-- slots (shifts) in time order: one with something to decide heads its cards, the ones
               in between (nothing waiting) sit side by side as chips -->
          <template v-for="(part, partIndex) in slotParts(group)" :key="part.slot?.id ?? `chips-${partIndex}`">
            <div v-if="!part.slot" class="flex flex-wrap gap-2">
              <component :is="slotLinked(chip) ? 'button' : 'span'" v-for="chip in part.chips" :key="chip.id"
                :type="slotLinked(chip) ? 'button' : undefined" @click="slotLinked(chip) && open(chip.schedule_id!)"
                :title="slotTitle(chip)"
                :class="['inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', slotClass(chip)]">
                <component :is="slotIcon(chip)" class="h-3.5 w-3.5" aria-hidden="true" />
                <span v-if="!group.type && manySlotTypes" class="h-2 w-2 rounded-full" :style="{ backgroundColor: chip.schedule_type?.color || '#94a3b8' }"></span>
                {{ timeRange(chip.start, chip.end) }}
                <span class="opacity-80">{{ slotPeople(chip) }}</span>
              </component>
            </div>

            <div v-else class="space-y-2">
              <div class="flex items-center gap-2">
                <component :is="slotLinked(part.slot) ? 'button' : 'span'"
                  :type="slotLinked(part.slot) ? 'button' : undefined" @click="slotLinked(part.slot) && open(part.slot.schedule_id!)"
                  :title="slotTitle(part.slot)"
                  :class="['inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', slotClass(part.slot)]">
                  <component :is="slotIcon(part.slot)" class="h-3.5 w-3.5" aria-hidden="true" />
                  <span v-if="!group.type && manySlotTypes" class="h-2 w-2 rounded-full" :style="{ backgroundColor: part.slot.schedule_type?.color || '#94a3b8' }"></span>
                  {{ timeRange(part.slot.start, part.slot.end) }}
                  <span class="opacity-80">· {{ slotPeople(part.slot) }}</span>
                </component>
                <span class="h-px flex-1 bg-slate-100 dark:bg-slate-800"></span>
              </div>
              <ul class="ml-3 space-y-3 border-l-2 border-slate-200 pl-3 dark:border-slate-700">
                <ApprovalCard v-for="item in part.pending" :key="item.id" :item="item" :when="timeOf(item)"
                  :linked="canViewDetails" :offline="offline"
                  @open="open(item.id)" @cancel="confirmCancel(item)" @decide="(action) => openDialog(item, action)" />
              </ul>
            </div>
          </template>

          <!-- what is not on one of the slots shown -->
          <ul v-if="unslotted(group).length" class="space-y-3">
            <ApprovalCard v-for="item in unslotted(group)" :key="item.id" :item="item" :when="timeOf(item)"
              :linked="canViewDetails" :offline="offline"
              @open="open(item.id)" @cancel="confirmCancel(item)" @decide="(action) => openDialog(item, action)" />
          </ul>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { CalendarDaysIcon, CheckCircleIcon, ClockIcon, ExclamationCircleIcon, UsersIcon } from '@heroicons/vue/20/solid'
import { intlLocale, t } from '../i18n'
import { schedulesApi, type ApprovalSlot, type ApprovalsDay, type ApprovalsOverview, type PendingSchedule } from '../api/schedules'
import { apiErrorMessage, isNetworkError } from '../utils/apiError'
import { useToastStore } from '../stores/toast'
import { useDialogStore } from '../stores/dialog'
import { useBadgesStore } from '../stores/badges'
import { useAuthStore } from '../stores/auth'
import { useConnectionStore } from '../stores/connection'
import { formatPeriod, formatServerDateTime, toInputDate } from '../utils/datetime'
import ApprovalCard from '../components/ApprovalCard.vue'
import ApprovalFilters from '../components/ApprovalFilters.vue'
import { STATUS_STYLE } from '../utils/statusStyle'

const router = useRouter()
const toast = useToastStore()
const dialog = useDialogStore()
const badges = useBadgesStore()
// an approve-only role may not have view_schedule: no link to a page it cannot open
const canViewDetails = useAuthStore().can('view_schedule')
// deciding needs the server
const connection = useConnectionStore()
const offline = computed(() => connection.status === 'offline')

const overview = ref<ApprovalsOverview | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

// the chosen types, kept on the device (none = every type they manage)
const TYPES_KEY = 'approvalsTypes'
const savedTypes = (): number[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(TYPES_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((id) => Number.isInteger(id)) : []
  } catch {
    return []
  }
}
const types = ref<number[]>(savedTypes())
watch(types, (value) => {
  try {
    localStorage.setItem(TYPES_KEY, JSON.stringify(value))
  } catch {
    /* storage unavailable */
  }
  load()
})

const load = async () => {
  loading.value = true
  error.value = null
  try {
    const data = await schedulesApi.fetchApprovals(types.value)
    // a type they no longer manage: forget it (the watcher loads again without it)
    const known = types.value.filter((id) => data.types.some((type) => type.id === id))
    if (known.length !== types.value.length) {
      types.value = known
      return
    }
    overview.value = data
    badges.pendingApprovals = data.pending_total
  } catch (e) {
    error.value = apiErrorMessage(e, t('approvals.loadFailed'))
  } finally {
    loading.value = false
  }
}

// ---- how days, times and slots read (shelter time, see utils/datetime)

/** "Today, Wed 9 Dec" / "Tomorrow, …" / "Fri 11 Dec": the days start with the server's today, in a row. */
const dayLabel = (date: string, index: number) => {
  const label = new Intl.DateTimeFormat(intlLocale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${date}T12:00:00Z`))
  if (index === 0) return `${t('approvals.today')}, ${label}`
  if (index === 1) return `${t('approvals.tomorrow')}, ${label}`
  return label
}

const countClass = (count: number) => (count ? 'text-slate-600 dark:text-slate-300' : 'text-danger-600 dark:text-danger-400')

const period = (item: { start: string; end: string | null; all_day: boolean }) =>
  formatPeriod(item.start, item.end, item.all_day, t('approvals.allDay'))

const time = (value: string) => formatServerDateTime(value, { timeStyle: 'short' })
const timeRange = (start: string, end: string | null) => (end ? `${time(start)} – ${time(end)}` : time(start))

/** Under its day's heading: only the hours, unless it runs over more days. */
const timeOf = (item: PendingSchedule) => {
  const sameDay = !item.end || toInputDate(item.start) === toInputDate(item.end)
  if (!sameDay) return period(item)
  return item.all_day ? t('approvals.allDay') : timeRange(item.start, item.end)
}

// ---- one block per schedule type, so the types don't mix

type TypeInfo = ApprovalsOverview['types'][number]
interface Group {
  /** null: a single block with no type line (only one type on screen) */
  type: TypeInfo | null
  approved: { schedules: number; people: number } | null
  slots: ApprovalSlot[]
  pending: PendingSchedule[]
}

const typesById = computed(() => new Map((overview.value?.types ?? []).map((type) => [type.id, type])))

/** Every shown type gets its line on every day (an empty one is how a gap shows); one type: no line. */
const dayGroups = (day: ApprovalsDay): Group[] => {
  const byType = day.approved_by_type ?? []
  if (byType.length < 2) {
    return [{ type: null, approved: null, slots: day.slots, pending: day.pending }]
  }
  return byType.map(({ type_id, schedules, people }) => ({
    type: typesById.value.get(type_id) ?? null,
    approved: { schedules, people },
    slots: day.slots.filter((slot) => slot.schedule_type?.id === type_id),
    pending: day.pending.filter((item) => item.schedule_type?.id === type_id),
  }))
}

/** The late ones, by type (only the types that have some; one type: no line). */
const pastGroups = computed<Group[]>(() => {
  const past = overview.value?.past ?? []
  const ids = [...new Set(past.map((item) => item.schedule_type?.id ?? 0))]
  if (ids.length < 2) return [{ type: null, approved: null, slots: [], pending: past }]
  const order = (id: number) => (overview.value?.types ?? []).findIndex((type) => type.id === id)
  return ids
    .sort((a, b) => order(a) - order(b))
    .map((id) => ({
      type: typesById.value.get(id) ?? null,
      approved: null,
      slots: [],
      pending: past.filter((item) => (item.schedule_type?.id ?? 0) === id),
    }))
})

const manySlotTypes = computed(() => (overview.value?.types.filter((type) => type.uses_slots).length ?? 0) > 1)

/** A run of slots with nothing to decide (chips), or one slot with the cards waiting on it. */
type SlotPart = { slot: null; chips: ApprovalSlot[]; pending: [] } | { slot: ApprovalSlot; chips: []; pending: PendingSchedule[] }

const slotParts = (group: Group): SlotPart[] => {
  const parts: SlotPart[] = []
  for (const slot of group.slots) {
    const pending = group.pending.filter((item) => item.slot_id === slot.id)
    const last = parts[parts.length - 1]
    if (pending.length) parts.push({ slot, chips: [], pending })
    else if (last && !last.slot) last.chips.push(slot)
    else parts.push({ slot: null, chips: [slot], pending: [] })
  }
  return parts
}

/** The cards not on one of the group's slots: after the slots. */
const unslotted = (group: Group) => {
  const ids = new Set(group.slots.map((slot) => slot.id))
  return group.pending.filter((item) => item.slot_id == null || !ids.has(item.slot_id))
}

const slotLinked = (slot: ApprovalSlot) => canViewDetails && slot.schedule_id !== null
const slotPeople = (slot: ApprovalSlot) => (slot.capacity ? `${slot.people}/${slot.capacity}` : slot.people)
// green once someone is approved; only waiting: neutral (the cards already show it); nobody: a faint red
const slotIcon = (slot: ApprovalSlot) =>
  slot.status === 'approved' ? CheckCircleIcon : slot.status === 'pending' ? ClockIcon : ExclamationCircleIcon
const slotClass = (slot: ApprovalSlot) => [
  slot.status === 'approved'
    ? STATUS_STYLE.approved.badge
    : slot.status === 'pending'
      ? 'border border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-300'
      : 'border border-danger-200 text-danger-500 dark:border-danger-900 dark:text-danger-400',
  slotLinked(slot) ? 'hover:opacity-80' : '',
]
const slotTitle = (slot: ApprovalSlot) => [
  slot.schedule_type?.name,
  slot.comment,
  slot.status ? t(`status.${slot.status}`) : t('approvals.slotEmpty'),
].filter(Boolean).join(' · ')

// ---- actions

const open = (id: number) => {
  if (canViewDetails) router.push({ name: 'ScheduleDetail', params: { id } })
}

/** Confirm the decision in the app's dialog, with an optional message for the internal note (and the schedule's messages). */
const openDialog = (item: PendingSchedule, action: 'approve' | 'reject') => {
  const approve = action === 'approve'

  dialog.prompt({
    title: t(approve ? 'approvals.approveTitle' : 'approvals.rejectTitle'),
    message: `${item.user?.name ?? t('approvals.unknownUser')} · ${item.schedule_type?.name ?? ''} · ${period(item)}`,
    tone: approve ? 'success' : 'danger',
    confirmLabel: t(approve ? 'approvals.approve' : 'approvals.reject'),
    cancelLabel: t('approvals.cancel'),
    field: { label: t('approvals.message'), help: t('approvals.messageHelp'), maxLength: 1000, rows: 3 },
    check: { label: t('approvals.postMessage'), help: t('approvals.postMessageHelp'), value: true },
    onConfirm: async (text, post) => {
      try {
        await (approve ? schedulesApi.approve(item.id, text, post) : schedulesApi.reject(item.id, text, post))
        toast.success(t(approve ? 'approvals.approved' : 'approvals.rejected'))
      } catch (e) {
        toast.error(apiErrorMessage(e, t('approvals.decisionFailed')))
        // bad connection: keep the dialog (and the typed message) open to try again
        if (isNetworkError(e)) throw e
      }
      // one decision can unblock others (someone who may go alone is now approved) and changes
      // the day's counts: reload all
      await load()
    },
  })
}

/**
 * The approver's own schedule: cancel it from here, as from its page. They may say why: posted in
 * its messages and quoted in the notice the people on it get.
 */
const confirmCancel = (item: PendingSchedule) => dialog.prompt({
  title: t('schedule.cancelTitle'),
  message: `${item.schedule_type?.name ?? ''} · ${period(item)}`,
  tone: 'danger',
  confirmLabel: t('schedule.cancelSchedule'),
  cancelLabel: t('schedule.keep'),
  field: { label: t('schedule.cancelMessage'), help: t('schedule.cancelMessageHelp'), maxLength: 2000, rows: 3 },
  onConfirm: async (text) => {
    try {
      // with people on it, theirs goes on with the first participant as its owner
      const result = await schedulesApi.cancelSchedule(item.id, 'admin', true, text?.trim() || undefined)
      // their own schedule: the system hands it over, no need to name who
      toast.success(item.user && result.user_id !== item.user.id
        ? t('schedule.cancelledMine')
        : t('schedule.cancelled'))
    } catch (e) {
      toast.error(apiErrorMessage(e, t('schedule.saveFailed')))
      if (isNetworkError(e)) throw e // keep the dialog open to retry
    }
    await load()
  },
})

onMounted(load)
</script>
