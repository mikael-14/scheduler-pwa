<template>
  <div class="mx-auto max-w-2xl space-y-4">
    <button type="button" @click="goBack"
      class="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
      <ChevronLeftIcon class="h-4 w-4" /> {{ t('schedule.back') }}
    </button>

    <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
      {{ isEdit ? t('schedule.editTitle') : t('schedule.newTitle') }}
    </h1>

    <p v-if="loading" class="text-sm text-slate-500">{{ t('schedule.loading') }}</p>
    <p v-else-if="loadError"
      class="page-card border-danger-200 bg-danger-50 p-4 text-sm text-danger-700 dark:border-danger-500/30 dark:bg-danger-500/10 dark:text-danger-300">
      {{ loadError }}
    </p>
    <p v-else-if="options && !bookableTypes.length"
      class="page-card border-dashed border-slate-300 px-4 py-6 text-center sm:p-6 text-sm text-slate-500 dark:border-slate-700">
      {{ t('schedule.noTypes') }}
    </p>

    <form v-else-if="options" @submit.prevent="submit" novalidate
      class="page-card space-y-5 border-slate-200 bg-white px-4 py-6 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <p v-if="connection.status !== 'online'"
        class="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
        {{ t('schedule.offlineHint') }}
      </p>

      <!-- started: only the staff's internal note changes (updates go in its messages, people who
           did not come are marked on its page) -->
      <p v-if="notesOnly"
        class="rounded-lg bg-slate-100 p-3 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-300">
        {{ t('schedule.startedOnlyNote') }}
      </p>

      <!-- the status is not changed here: from the badge on the schedule's page (StatusSheet),
           with a message, as each decision -->
      <FieldError :errors="errors.status" />

      <!-- Type -->
      <fieldset :disabled="notesOnly">
        <legend class="text-sm font-medium text-slate-700 dark:text-slate-300">{{ t('schedule.type') }}</legend>
        <div class="mt-2 grid gap-2 sm:grid-cols-2">
          <label v-for="option in bookableTypes" :key="option.id" :class="['flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition',
            form.schedule_type_id === option.id
              ? 'border-primary-500 bg-primary-50 ring-1 ring-primary-500 dark:bg-primary-500/10'
              : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600']">
            <input type="radio" class="sr-only" :value="option.id" v-model="form.schedule_type_id" />
            <span class="mt-1 h-3 w-3 shrink-0 rounded-full"
              :style="{ backgroundColor: option.color || '#94a3b8' }"></span>
            <span class="min-w-0">
              <span class="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                {{ option.name }}
                <span v-if="option.ended" class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">{{ t('schedule.typeEnded') }}</span>
              </span>
              <span v-if="option.description" class="block text-xs text-slate-500 dark:text-slate-400">{{
                option.description }}</span>
            </span>
          </label>
        </div>
        <FieldError :errors="errors.schedule_type_id" />
      </fieldset>

      <!-- Slots (shifts): a schedule of this type is on one of its slots; each person books their own,
           and moves it to another slot with room until it starts -->
      <fieldset v-if="slotPicking">
        <legend class="text-sm font-medium text-slate-700 dark:text-slate-300">{{ t('slots.pick') }}</legend>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">{{ t(isEdit ? 'slots.switchHelp' : 'slots.pickHelp') }}</p>
        <p v-if="slotsLoading" class="mt-3 text-sm text-slate-500">{{ t('slots.loading') }}</p>
        <p v-else-if="slotsError" class="mt-3 text-sm text-danger-600 dark:text-danger-400">{{ slotsError }}</p>
        <p v-else-if="!slots.length"
          class="mt-3 rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 dark:border-slate-700">
          {{ t('slots.none') }}
        </p>
        <div v-else class="mt-3 space-y-4">
          <div v-for="group in slotDays" :key="group.day">
            <p class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{{ group.label }}</p>
            <div class="mt-2 grid gap-2 sm:grid-cols-2">
              <label v-for="slot in group.slots" :key="slot.id" :class="['flex items-start gap-3 rounded-xl border p-3 transition',
                slotDisabled(slot) ? 'cursor-default opacity-70' : 'cursor-pointer',
                selectedSlot === slot.id
                  ? 'border-primary-500 bg-primary-50 ring-1 ring-primary-500 dark:bg-primary-500/10'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600']">
                <input type="radio" class="sr-only" :value="slot.id" v-model="selectedSlot" :disabled="slotDisabled(slot)" />
                <ClockIcon class="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span class="min-w-0 flex-1">
                  <span class="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    {{ slotTime(slot) }}
                    <span :class="['rounded-full px-2 py-0.5 text-[10px] font-medium', slotBadge(slot).class]">{{ slotBadge(slot).label }}</span>
                  </span>
                  <span class="block text-xs text-slate-500 dark:text-slate-400">{{ slotPeople(slot.people, slot.capacity) }}</span>
                  <span v-if="slot.comment" class="mt-1 block whitespace-pre-line text-xs text-slate-600 dark:text-slate-300">{{ slot.comment }}</span>
                  <router-link v-if="slot.mine && slot.schedule_id && slot.id !== currentSlotId" :to="{ name: 'ScheduleDetail', params: { id: slot.schedule_id } }"
                    class="mt-1 inline-block text-xs font-medium text-primary-600 hover:underline dark:text-primary-400">
                    {{ t('slots.open') }}
                  </router-link>
                </span>
              </label>
            </div>
          </div>
        </div>
        <FieldError :errors="errors.slot" />
      </fieldset>

      <template v-else-if="type">
        <!-- the type's rules, so nobody has to find out by trial and error -->
        <p v-if="typeRules" class="text-sm font-bold text-slate-600 dark:text-slate-300">{{ typeRules }}</p>

        <!-- start, end and the all day switch on one row, the switch only as wide as it needs -->
        <div :class="['grid gap-4', type.range && allDayOffered ? 'sm:grid-cols-[1fr_1fr_auto]' : 'sm:grid-cols-2']">
          <label class="block text-sm font-medium text-slate-700 dark:text-slate-300">
            {{ t('schedule.start') }}
            <!-- keyed on the mode: a fresh input takes the new type before its value, else the browser
                 drops a date put into a datetime-local field (and the reverse) and shows it empty -->
            <input :key="form.all_day ? 'start-date' : 'start-datetime'" v-model="form.start"
              :type="form.all_day ? 'date' : 'datetime-local'" step="300" required
              :min="limits.min" :max="limits.max" :class="inputClass" :disabled="timesLocked || notesOnly" />
            <FieldError :errors="fieldErrors('start')" />
          </label>
          <label v-if="type.range" class="block text-sm font-medium text-slate-700 dark:text-slate-300">
            {{ t('schedule.end') }}
            <input :key="form.all_day ? 'end-date' : 'end-datetime'" v-model="form.end"
              :type="form.all_day ? 'date' : 'datetime-local'" step="300" required
              :min="form.start || limits.min" :max="limits.max" :class="inputClass" :disabled="timesLocked || notesOnly" />
            <FieldError :errors="fieldErrors('end')" />
          </label>
          <div v-if="allDayOffered" class="text-sm font-medium text-slate-700 dark:text-slate-300">
            <span id="all-day-label">{{ t('schedule.allDay') }}</span>
            <!-- same height as the date inputs (p-2 + text-sm + border), so the switch lines up with them -->
            <div class="mt-1 flex h-[38px] items-center">
              <button type="button" role="switch" :aria-checked="form.all_day" aria-labelledby="all-day-label"
                @click="setAllDay(!form.all_day)" :disabled="notesOnly"
                :class="['relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900', form.all_day ? 'bg-primary-600' : 'bg-slate-300 dark:bg-slate-700']">
                <span
                  :class="['inline-block h-5 w-5 rounded-full bg-white shadow transition', form.all_day ? 'translate-x-5' : 'translate-x-0.5']"></span>
              </button>
            </div>
            <FieldError :errors="errors.all_day" />
          </div>
        </div>
        <p v-if="timesLocked" class="text-xs text-slate-500 dark:text-slate-400">{{ t('slots.timesFixed') }}</p>
      </template>

      <!-- Owner: for people who may book for others (new) / hand a schedule over (edit) -->
      <div v-if="choosesOwner && !notesOnly" class="text-sm font-medium text-slate-700 dark:text-slate-300">
        <label for="schedule-owner">{{ t('schedule.owner') }}</label>
        <PersonSelect id="schedule-owner" v-model="form.user_id" :people="ownerPeople"
          :none="{ label: t('schedule.ownerMe'), name: me?.name ?? t('schedule.ownerMe'), avatar_url: me?.avatar_url }"
          :search-placeholder="t('schedule.searchPeople')" :empty-text="t('schedule.nobodyFound')" />
        <FieldError :errors="errors.user_id" />
      </div>

      <!-- Participants (fixed once it started) -->
      <div v-if="!notesOnly">
        <p class="text-sm font-medium text-slate-700 dark:text-slate-300">{{ t('schedule.participants') }}</p>
        <div v-if="selectedPeople.length" class="mt-2 flex flex-wrap gap-1.5">
          <button v-for="person in selectedPeople" :key="person.id" type="button" @click="toggleParticipant(person.id)"
            class="inline-flex items-center gap-1.5 rounded-full bg-primary-50 py-1 pl-1 pr-2.5 text-xs font-medium text-primary-700 hover:bg-primary-100 dark:bg-primary-500/15 dark:text-primary-300">
            <UserAvatar :name="person.name" :src="person.avatar_url" size="h-5 w-5" />
            {{ person.name }}
            <InactiveBadge v-if="person.inactive" />
            <XMarkIcon class="h-3.5 w-3.5" />
          </button>
        </div>
        <!-- the list opens on tap, before typing; the search only narrows it. Picking someone, or
          leaving the field, closes it. After Esc the field keeps focus: a tap or typing reopens it -->
        <input ref="peopleInput" v-model="peopleSearch" type="search" :placeholder="t('schedule.searchPeople')" :class="inputClass"
          @focus="peopleOpen = true" @click="peopleOpen = true" @input="peopleOpen = true"
          @blur="closePeople" @keydown.esc="closePeople" />
        <ul v-if="peopleOpen"
          class="mt-1 max-h-48 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700">
          <li v-for="person in matchingPeople" :key="person.id">
            <!-- mousedown.prevent: the field's blur would close the list before the click lands -->
            <button type="button" @mousedown.prevent @click="addParticipant(person.id)"
              class="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
              <UserAvatar :name="person.name" :src="person.avatar_url" />
              <span class="min-w-0 truncate">{{ person.name }}</span>
            </button>
          </li>
          <li v-if="!matchingPeople.length" class="px-3 py-2 text-sm text-slate-500">{{ t('schedule.nobodyFound') }}
          </li>
        </ul>
        <FieldError :errors="errors.schedule_users" />
      </div>

      <!-- description and internal note: closed until wanted, open when one is already filled -->
      <div class="rounded-lg border border-slate-200 dark:border-slate-700">
        <button type="button" @click="notesOpen = !notesOpen" :aria-expanded="notesOpen" aria-controls="schedule-notes"
          class="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60">
          <span>
            {{ seesNote ? t('schedule.notesStaff') : t('schedule.description') }}
            <span v-if="!notesOpen && notesFilled" class="ml-1 text-xs font-normal text-slate-500">· {{ t('schedule.notesFilled') }}</span>
          </span>
          <ChevronDownIcon :class="['h-5 w-5 text-slate-400 transition-transform', notesOpen && 'rotate-180']" />
        </button>

        <div v-show="notesOpen" id="schedule-notes" class="space-y-4 border-t border-slate-200 px-3 py-4 dark:border-slate-700">
          <!-- fixed once it started: updates go in its messages -->
          <label v-if="!notesOnly" class="block text-sm font-medium text-slate-700 dark:text-slate-300">
            {{ t('schedule.description') }}
            <textarea v-model="form.description" rows="3" maxlength="255" :class="inputClass"></textarea>
            <FieldError :errors="errors.description" />
          </label>

          <!-- Staff only. A new schedule is pending; it is approved / rejected, cancelled or marked
            as not shown from its page (or, by admins and managers, with the status above), and
            completed by the server -->
          <label v-if="seesNote" class="block text-sm font-medium text-slate-700 dark:text-slate-300">
            {{ t('schedule.internalNote') }}
            <textarea v-model="form.internal_note" rows="2" maxlength="255" :class="inputClass"></textarea>
            <span class="mt-1 block text-xs font-normal text-slate-500">{{ t('schedule.internalNoteHelp') }}</span>
            <FieldError :errors="errors.internal_note" />
          </label>
        </div>
      </div>

      <p v-if="!isEdit" class="text-xs text-slate-500 dark:text-slate-400">
        {{ t('schedule.needsApproval') }}
      </p>

      <div
        class="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:justify-end">
        <button type="button" @click="goBack" :disabled="saving"
          class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800">
          {{ t('common.cancel') }}
        </button>
        <button type="submit" :disabled="saving || !type || connection.status === 'offline' || (slotMode && !selectedSlot)"
          class="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-500 disabled:opacity-60">
          <ArrowPathIcon v-if="saving" class="h-4 w-4 animate-spin" />
          {{ isEdit ? t('schedule.save') : slotMode ? t('slots.take') : t('schedule.create') }}
        </button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronDownIcon, ChevronLeftIcon, XMarkIcon } from '@heroicons/vue/20/solid'
import { ArrowPathIcon, ClockIcon } from '@heroicons/vue/24/outline'
import { t } from '../i18n'
import { schedulesApi, type ScheduleFormOptions, type ScheduleInput, type ScheduleSlot } from '../api/schedules'
import { apiErrorMessage } from '../utils/apiError'
import { formatServerDateTime, toApiDateTime, toInputDate, toInputDateTime } from '../utils/datetime'
import { slotPeople } from '../utils/slots'
import { defaultStartTime, hoursProblem, inputLimits, rulesSummary } from '../utils/scheduleRules'
import { useToastStore } from '../stores/toast'
import { useConnectionStore } from '../stores/connection'
import { useAuthStore } from '../stores/auth'
import FieldError from '../components/common/FieldError.vue'
import PersonSelect from '../components/common/PersonSelect.vue'
import UserAvatar from '../components/common/UserAvatar.vue'
import InactiveBadge from '../components/common/InactiveBadge.vue'

const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const connection = useConnectionStore()
const authStore = useAuthStore()
// the signed-in user, for the owner's "Me" choice
const me = computed(() => authStore.user)

const isEdit = computed(() => !!route.params.id)
const options = ref<ScheduleFormOptions | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const saving = ref(false)
const errors = ref<Record<string, string[]>>({})
const peopleSearch = ref('')
const peopleOpen = ref(false)
const peopleInput = ref<HTMLInputElement | null>(null)

const form = reactive({
  schedule_type_id: null as number | null,
  start: '',
  end: '',
  all_day: false,
  description: '',
  internal_note: '',
  user_id: null as number | null,
  participants: [] as number[],
})

const inputClass = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white'

// types that ended (end date or last slot passed) are hidden from everyone; only the one an edited schedule already has stays
const originalTypeId = ref<number | null>(null)
const bookableTypes = computed(() => (options.value?.types ?? []).filter((option) =>
  (!option.ended || option.id === originalTypeId.value)
  // an existing schedule can't move onto a type with slots: those are taken from a new schedule
  && (!isEdit.value || !option.uses_slots || option.id === originalTypeId.value)))

const type = computed(() => options.value?.types.find((option) => option.id === form.schedule_type_id) ?? null)
// booking for others, the past and the internal note only on the types the user manages
// (an older server sends no `managed`: every type, as before)
const onManagedType = computed(() => type.value?.managed !== false)
const seesNote = computed(() => !!options.value?.can.internal_note && onManagedType.value)

// Types with slots (shifts): a new schedule is a place on one of its slots (ScheduleSlots on the API)
const slotMode = computed(() => !isEdit.value && !!type.value?.uses_slots)
// a schedule booked on a slot keeps the slot's times
const timesLocked = computed(() => isEdit.value && !!type.value?.uses_slots)
// started (without update_past_schedule): only the description and the internal note change
const notesOnly = ref(false)
const slots = ref<ScheduleSlot[]>([])
const slotsLoading = ref(false)
const slotsError = ref<string | null>(null)
const selectedSlot = ref<number | null>(null)

// editing a schedule booked on a slot: the slot it is on (it can move to another one with room)
const currentSlotId = ref<number | null>(null)
// the slots are offered for a new booking, and to move a booking that has not started
const slotPicking = computed(() => !!type.value?.uses_slots && !notesOnly.value)
/** Not pickable: why it can't be booked, or another slot the user is on already (theirs stays pickable). */
const slotDisabled = (slot: ScheduleSlot) => slot.id !== currentSlotId.value && (slot.mine || !!slot.problem)

async function loadSlots() {
  slots.value = []
  selectedSlot.value = isEdit.value ? currentSlotId.value : null
  slotsError.value = null
  if (!slotPicking.value || !type.value) return
  const typeId = type.value.id
  slotsLoading.value = true
  try {
    const found = await schedulesApi.fetchSlots(typeId)
    if (type.value?.id === typeId) slots.value = found
  } catch (e) {
    slotsError.value = apiErrorMessage(e, t('slots.loadFailed'))
  } finally {
    slotsLoading.value = false
  }
}
watch(slotPicking, loadSlots)
watch(() => form.schedule_type_id, () => { if (slotPicking.value) loadSlots() })

const slotDay = (slot: ScheduleSlot) => toInputDate(slot.start)
/** The slots by day: "sábado, 21 de novembro" and its slots. */
const slotDays = computed(() => {
  const days: { day: string; label: string; slots: ScheduleSlot[] }[] = []
  for (const slot of slots.value) {
    const day = slotDay(slot)
    let group = days.find((item) => item.day === day)
    if (!group) {
      group = { day, label: formatServerDateTime(slot.start, { weekday: 'long', day: 'numeric', month: 'long' }), slots: [] }
      days.push(group)
    }
    group.slots.push(slot)
  }
  return days
})
const slotTime = (slot: ScheduleSlot) =>
  `${formatServerDateTime(slot.start, { timeStyle: 'short' })} – ${formatServerDateTime(slot.end, { timeStyle: 'short' })}`
const slotBadge = (slot: ScheduleSlot) => {
  if (slot.mine) return { label: t('slots.mine'), class: 'bg-success-100 text-success-700 dark:bg-success-500/15 dark:text-success-300' }
  if (slot.full) return { label: t('slots.full'), class: 'bg-danger-100 text-danger-700 dark:bg-danger-500/15 dark:text-danger-300' }
  if (slot.problem) return { label: t('slots.closed'), class: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' }
  return { label: t('slots.free'), class: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' }
}

// the owner, as the API allows it: create_any_schedule on a new one (book_for_others),
// update_any_schedule to hand one over (hand_over)
const choosesOwner = computed(() => onManagedType.value && !!(isEdit.value ? options.value?.can.hand_over : options.value?.can.book_for_others))

// "all day" (no hours): on types that allow it, for people allowed to give no hours; an
// all-day schedule opened by someone else keeps the switch, so it can be turned off
const openedAllDay = ref(false)
const allDayOffered = computed(() => !!type.value?.all_day && (!!options.value?.can.all_day || openedAllDay.value))

// The type's rules (utils/scheduleRules, the same the API enforces): when it may be booked,
// whether it needs an end. Its daily hours are only mentioned when a time falls outside them.
const typeRules = computed(() => rulesSummary(type.value))

/** The chosen times against the type's daily hours, as the API checks them (null = fine). */
const hoursIssue = computed(() => hoursProblem(type.value, form.start, form.end, form.all_day))

// a changed time drops the old messages about the times (the hours one follows the times live)
watch(() => [form.start, form.end, form.all_day, form.schedule_type_id], () => {
  delete errors.value.start
  delete errors.value.end
})

/** A field's errors: the server's or the form's, else the hours message as soon as a time is outside. */
const fieldErrors = (field: 'start' | 'end') =>
  errors.value[field]?.length ? errors.value[field] : hoursIssue.value?.field === field ? [hoursIssue.value.message] : undefined

/** The browser pickers stop at the type's dates, and at today without the "past dates" permission. */
const limits = computed(() => inputLimits(type.value, form.all_day, !!options.value?.can.past_dates && onManagedType.value))

const ownerId = computed(() => form.user_id)

type FormPerson = ScheduleFormOptions['people'][number]
// people already on the schedule being edited who are no longer offered (inactive: deactivated or
// rejected). They stay shown, marked, until changed; once removed they cannot be picked again.
const keptOwner = ref<FormPerson | null>(null)
const keptParticipants = ref<FormPerson[]>([])
const withKept = (kept: FormPerson[]) => {
  const offered = options.value?.people ?? []
  return [...offered, ...kept.filter((person) => !offered.some((option) => option.id === person.id))]
}
const ownerPeople = computed(() => withKept(keptOwner.value ? [keptOwner.value] : []))
const selectedPeople = computed(() =>
  withKept(keptParticipants.value).filter((person) => form.participants.includes(person.id)))
const matchingPeople = computed(() => {
  const search = peopleSearch.value.trim().toLowerCase()
  return (options.value?.people ?? [])
    .filter((person) => !form.participants.includes(person.id) && person.id !== ownerId.value)
    .filter((person) => person.name.toLowerCase().includes(search))
    .slice(0, 50)
})

const toggleParticipant = (id: number) => {
  form.participants = form.participants.includes(id)
    ? form.participants.filter((participant) => participant !== id)
    : [...form.participants, id]
}

const closePeople = () => {
  peopleOpen.value = false
  peopleSearch.value = ''
}

/** A pick closes the list and leaves the field (the phone keyboard goes away); a tap reopens it. */
const addParticipant = (id: number) => {
  toggleParticipant(id)
  peopleInput.value?.blur()
  closePeople()
}

/** Switching all day on/off keeps the chosen days. */
const setAllDay = (value: boolean) => {
  const defaultTime = defaultStartTime(type.value)
  const convert = (input: string) => {
    if (!input) return ''
    const [date] = input.split('T')
    return value ? date : `${date}T${defaultTime}`
  }
  form.all_day = value
  form.start = convert(form.start)
  form.end = convert(form.end)
}

// A type that does not allow all day, or has no end, drops those values
watch(type, (current) => {
  if (!current) return
  if (!allDayOffered.value && form.all_day) setAllDay(false)
  if (!current.range) form.end = ''
  else if (!form.end && form.start && !form.all_day) form.end = plusOneHour(form.start)
  else if (!form.end && form.start) form.end = form.start
})

function plusOneHour(input: string): string {
  const [date, time = '09:00'] = input.split('T')
  const [hours, minutes] = time.split(':').map(Number)
  const next = new Date(Date.UTC(...(date.split('-').map(Number) as [number, number, number]), hours + 1, minutes))
  return `${next.toISOString().slice(0, 10)}T${next.toISOString().slice(11, 16)}`
}

/** New schedule: the slot tapped in the calendar, if any. */
/** The description / internal note section: closed by default, opened on load when one has text. */
const notesOpen = ref(false)
const notesFilled = computed(() => !!form.description.trim() || (!!seesNote.value && !!form.internal_note.trim()))

function prefillFromQuery() {
  const start = typeof route.query.start === 'string' ? route.query.start : ''
  if (!start) return
  form.start = start.includes('T') ? start : `${start}T${defaultStartTime(type.value)}`
}

async function load() {
  loading.value = true
  loadError.value = null
  try {
    const [formOptions, schedule] = await Promise.all([
      schedulesApi.formOptions(),
      isEdit.value ? schedulesApi.fetchSchedule(route.params.id as string) : Promise.resolve(null),
    ])
    options.value = formOptions

    if (schedule) {
      // nothing to edit here (its status changes from its page): back to it
      if (!schedule.can.update && !schedule.can.update_note) {
        router.replace({ name: 'ScheduleDetail', params: { id: schedule.id } })
        return
      }
      notesOnly.value = !schedule.can.update
      currentSlotId.value = schedule.slot?.id ?? null
      form.schedule_type_id = schedule.schedule_type_id
      originalTypeId.value = schedule.schedule_type_id
      form.all_day = schedule.all_day
      openedAllDay.value = schedule.all_day
      form.start = schedule.all_day ? toInputDate(schedule.start) : toInputDateTime(schedule.start)
      form.end = schedule.all_day ? toInputDate(schedule.end) : toInputDateTime(schedule.end)
      form.description = schedule.description ?? ''
      form.internal_note = schedule.internal_note ?? ''
      form.user_id = formOptions.can.hand_over ? schedule.user_id : null
      form.participants = schedule.schedule_users.map((participant) => participant.user_id)
      keptOwner.value = schedule.user
        ? { id: schedule.user.id, name: schedule.user.name, avatar_url: schedule.user.avatar_url, inactive: schedule.user.inactive }
        : null
      keptParticipants.value = schedule.schedule_users.map((participant) => ({
        id: participant.user_id, name: participant.name ?? '?', avatar_url: participant.avatar_url, inactive: participant.inactive,
      }))
      notesOpen.value = notesOnly.value || notesFilled.value
    } else {
      // a link can pick the type (e.g. a "nobody yet for Walks" alert), if it is still active
      const wanted = Number(route.query.type)
      form.schedule_type_id = bookableTypes.value.find((option) => option.id === wanted)?.id ?? bookableTypes.value[0]?.id ?? null
      prefillFromQuery()
    }
  } catch (e) {
    loadError.value = apiErrorMessage(e, t('schedule.loadFailed'))
  } finally {
    loading.value = false
  }
}

/** Started: the API takes only the staff's internal note (the description is fixed). */
function notesPayload(): Partial<ScheduleInput> {
  return { internal_note: form.internal_note.trim() || null }
}

function payload(): ScheduleInput {
  const current = type.value!
  const input: ScheduleInput = {
    schedule_type_id: current.id,
    start: toApiDateTime(form.start, form.all_day),
    end: current.range && form.end ? toApiDateTime(form.end, form.all_day) : null,
    all_day: allDayOffered.value ? form.all_day : false,
    description: form.description.trim() || null,
    schedule_users: form.participants.filter((id) => id !== form.user_id).map((user_id) => ({ user_id })),
  }
  if (choosesOwner.value) input.user_id = form.user_id
  if (seesNote.value) input.internal_note = form.internal_note.trim() || null
  // on a slot: the one picked (the server gives it the slot's times)
  if (current.uses_slots && selectedSlot.value) input.schedule_type_slot_id = selectedSlot.value
  return input
}

/** Errors the browser can catch before asking the server. */
function localErrors(): Record<string, string[]> {
  const found: Record<string, string[]> = {}
  // on a slot the times are the slot's
  if (slotPicking.value) {
    if (!selectedSlot.value) found.slot = [t('schedule.required')]
    return found
  }
  if (!form.start) found.start = [t('schedule.required')]
  if (type.value?.range && !form.end) found.end = [t('schedule.required')]
  if (form.start && form.end && form.end < form.start) found.end = [t('schedule.endBeforeStart')]
  else if (hoursIssue.value) found[hoursIssue.value.field] ??= [hoursIssue.value.message]
  return found
}

async function submit() {
  if (saving.value || !type.value) return
  // the times are not sent once it started, so they are not checked either
  errors.value = notesOnly.value ? {} : localErrors()
  if (Object.keys(errors.value).length) return

  saving.value = true
  try {
    let saved: { id: number } | null = null
    if (!isEdit.value) {
      saved = await schedulesApi.createSchedule(payload())
    } else {
      const id = route.params.id as string
      saved = await schedulesApi.updateSchedule(id, notesOnly.value ? notesPayload() : payload())
    }
    toast.success(t(isEdit.value ? 'schedule.saved' : 'schedule.created'))
    router.replace({ name: 'ScheduleDetail', params: { id: saved.id } })
  } catch (e: any) {
    // field errors next to their field (the type's rules come back from the server)
    const serverErrors = e?.response?.data?.errors
    if (serverErrors && typeof serverErrors === 'object') {
      errors.value = Object.entries(serverErrors).reduce((all, [key, messages]) => {
        const field = key.startsWith('schedule_users') ? 'schedule_users' : key === 'schedule_type_slot_id' ? 'slot' : key
        all[field] = [...(all[field] ?? []), ...(messages as string[])]
        return all
      }, {} as Record<string, string[]>)
      // an error in a closed section would go unseen
      if (errors.value.description || errors.value.internal_note) notesOpen.value = true
    }
    toast.error(apiErrorMessage(e, t('schedule.saveFailed')))
    // someone may have taken the last place: show the slots as they are now (keeping the pick)
    if (slotPicking.value) {
      const picked = selectedSlot.value
      await loadSlots()
      selectedSlot.value = picked
    }
  } finally {
    saving.value = false
  }
}

const goBack = () => (window.history.length > 1 ? router.back() : router.push({ name: 'Calendar' }))

onMounted(load)
</script>
