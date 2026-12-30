<template>
  <div class="mx-auto max-w-2xl space-y-4">
    <button type="button" @click="goBack"
      class="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
      <ChevronLeftIcon class="h-4 w-4" /> {{ t('schedule.back') }}
    </button>

    <article class="page-card overflow-hidden border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="space-y-4 px-4 py-4 sm:space-y-5 sm:p-6">
        <!-- the day, with the days before and after a tap away (the board of a past day is its diary) -->
        <header class="flex items-center gap-2">
          <RouterLink :to="dayPath(-1)" :aria-label="t('board.previousDay')" :title="t('board.previousDay')"
            class="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <ChevronLeftIcon class="h-5 w-5" />
          </RouterLink>
          <div class="min-w-0 flex-1 text-center">
            <p class="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">{{ t('board.title') }}</p>
            <h1 class="text-lg font-bold text-slate-900 dark:text-white">{{ dayLabel }}</h1>
          </div>
          <RouterLink :to="dayPath(1)" :aria-label="t('board.nextDay')" :title="t('board.nextDay')"
            class="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <ChevronRightIcon class="h-5 w-5" />
          </RouterLink>
        </header>

        <p v-if="!valid" class="text-sm text-danger-700 dark:text-danger-300">{{ t('board.notFound') }}</p>
        <ScheduleMessages v-else :board="board" :online="online" />
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/vue/20/solid'
import { t, intlLocale } from '../i18n'
import { useConnectionStore } from '../stores/connection'
import ScheduleMessages from '../components/ScheduleMessages.vue'

/**
 * A type's day board (/board/:typeId/:date): the notices and the messages shared by everyone on
 * its schedules that day. Opened from a notification, a schedule or the agenda.
 */
const route = useRoute()
const router = useRouter()
const connection = useConnectionStore()
const online = computed(() => connection.status !== 'offline')

const typeId = computed(() => Number(route.params.typeId))
const date = computed(() => String(route.params.date))
const valid = computed(() => Number.isInteger(typeId.value) && typeId.value > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date.value))
const board = computed(() => ({ type_id: typeId.value, date: date.value }))

const dayLabel = computed(() => (valid.value
  ? new Intl.DateTimeFormat(intlLocale(), { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${date.value}T00:00:00Z`))
  : ''))

const dayPath = (offset: number) => {
  const day = new Date(`${valid.value ? date.value : new Date().toISOString().slice(0, 10)}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + offset)
  return `/board/${typeId.value}/${day.toISOString().slice(0, 10)}`
}

const goBack = () => (window.history.length > 1 ? router.back() : router.push({ name: 'Calendar' }))
</script>
