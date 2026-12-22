<template>
  <!-- a copy of this schedule in the phone's calendar (later changes don't follow: see Settings);
       closed until wanted, so the messages below stay close -->
  <details class="group">
    <summary class="flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 [&::-webkit-details-marker]:hidden">
      <CalendarDaysIcon class="h-4 w-4" aria-hidden="true" />
      {{ t('addToCalendar.title') }}
      <ChevronDownIcon class="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
    </summary>
    <div class="mt-2 space-y-2">
    <!-- two equal columns, side by side even on a narrow phone -->
    <div class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      <template v-for="option in options" :key="option">
        <a v-if="option === 'google'" :href="googleUrl" target="_blank" rel="noopener" :class="BUTTON">
          <CalendarDaysIcon class="h-4 w-4" aria-hidden="true" />
          {{ t('addToCalendar.google') }}
        </a>
        <button v-else type="button" @click="openFile" :disabled="opening || !online" :class="[BUTTON, 'disabled:opacity-50']">
          <ArrowPathIcon v-if="opening" class="h-4 w-4 animate-spin" aria-hidden="true" />
          <ArrowDownTrayIcon v-else class="h-4 w-4" aria-hidden="true" />
          {{ t('addToCalendar.file') }}
        </button>
      </template>
    </div>
    <p class="text-xs text-slate-500 dark:text-slate-400">
      {{ t('addToCalendar.help') }}
      <RouterLink :to="{ name: 'Settings', hash: '#phone-calendar' }" class="font-medium underline">{{ t('addToCalendar.helpLink') }}</RouterLink>
    </p>
    </div>
  </details>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDownTrayIcon, ArrowPathIcon, CalendarDaysIcon, ChevronDownIcon } from '@heroicons/vue/20/solid'
import { t } from '../../i18n'
import type { Schedule } from '../../api/schedules'
import { calendarApi } from '../../api/calendar'
import { googleCalendarUrl, isAppleDevice } from '../../utils/calendarLinks'
import { apiErrorMessage } from '../../utils/apiError'
import { useToastStore } from '../../stores/toast'

const props = defineProps<{ schedule: Schedule; online: boolean }>()

const BUTTON = 'inline-flex min-w-0 items-center justify-center gap-1.5 text-center leading-tight rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'

const toast = useToastStore()
const opening = ref(false)

// the phone's own calendar first: Apple Calendar opens the file, Android usually has Google
const options = isAppleDevice() ? (['file', 'google'] as const) : (['google', 'file'] as const)

const googleUrl = computed(() => googleCalendarUrl(props.schedule, props.schedule.schedule_type?.name ?? t('calendar.scheduledEvent')))

/** The .ics file: Apple Calendar (and Outlook, Samsung Calendar...) offer to add it. */
const openFile = async () => {
  opening.value = true
  try {
    window.location.href = await calendarApi.eventFileUrl(props.schedule.id)
  } catch (e) {
    toast.error(apiErrorMessage(e, t('addToCalendar.failed')))
  } finally {
    opening.value = false
  }
}
</script>
