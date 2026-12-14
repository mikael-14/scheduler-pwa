<template>
  <!-- My schedules in the phone's calendar: a feed it subscribes to and refreshes on its own -->
  <fieldset id="phone-calendar" :disabled="connection.status === 'offline'" class="min-w-0 scroll-mt-20 disabled:opacity-60">
    <div class="page-card border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="px-4 py-6 sm:p-6">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
            <CalendarIcon class="h-6 w-6" />
          </div>
          <div>
            <h3 class="text-lg font-medium text-slate-900 dark:text-white">{{ t('phoneCalendar.title') }}</h3>
            <p class="text-sm text-slate-500 dark:text-slate-400">{{ t('phoneCalendar.help') }}</p>
          </div>
        </div>

        <p v-if="loading" class="mt-6 text-sm text-slate-500">{{ t('phoneCalendar.loading') }}</p>

        <div v-else-if="!feed" class="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <p class="text-xs text-slate-500 dark:text-slate-400">{{ t('phoneCalendar.offHelp') }}</p>
          <button type="button" @click="turnOn" :disabled="busy"
            class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-500 disabled:opacity-50">
            <ArrowPathIcon v-if="busy" class="h-4 w-4 animate-spin" />
            {{ t('phoneCalendar.turnOn') }}
          </button>
        </div>

        <div v-else class="mt-6 space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <!-- one tap to subscribe: the phone's own calendar first -->
          <div class="grid gap-2 sm:grid-cols-2">
            <a v-for="option in subscribeOptions" :key="option.key" :href="option.href"
              :target="option.key === 'google' ? '_blank' : undefined" rel="noopener"
              class="flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold shadow-sm"
              :class="option.primary ? 'bg-primary-600 text-white hover:bg-primary-500' : 'border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'">
              <CalendarDaysIcon class="h-5 w-5" />
              {{ option.label }}
            </a>
          </div>

          <p v-if="android" class="text-xs text-slate-500 dark:text-slate-400">{{ t('phoneCalendar.chromeNote') }}</p>

          <!-- phones: the Google Calendar app can't add a calendar by its address, a computer can -->
          <div v-if="mobile" class="rounded-lg bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <p class="font-medium">{{ t('phoneCalendar.googleMobileTitle') }}</p>
            <ol class="mt-2 list-decimal space-y-1 pl-5">
              <li>{{ t('phoneCalendar.googleMobileStep1') }}</li>
              <li>{{ t('phoneCalendar.googleMobileStep2') }}</li>
              <li>{{ t('phoneCalendar.googleMobileStep3') }}</li>
            </ol>
          </div>

          <ul class="list-disc space-y-1 pl-5 text-xs text-slate-500 dark:text-slate-400">
            <li>{{ t('phoneCalendar.googleNote') }}</li>
            <li v-if="!android">{{ t('phoneCalendar.appleNote') }}</li>
            <li>{{ t('phoneCalendar.oneWay') }}</li>
          </ul>

          <!-- the address, for other calendars (Outlook...) -->
          <div>
            <label for="feed-url" class="text-xs font-medium text-slate-500 dark:text-slate-400">{{ t('phoneCalendar.address') }}</label>
            <div class="mt-1 flex gap-2">
              <input id="feed-url" :value="feed.https" readonly @focus="($event.target as HTMLInputElement).select()"
                class="block w-full min-w-0 rounded-lg border-slate-300 bg-slate-50 text-xs text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200" />
              <button type="button" @click="copy" :aria-label="t('phoneCalendar.copy')" :title="t('phoneCalendar.copy')"
                class="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                <ClipboardDocumentIcon class="h-4 w-4" />
              </button>
            </div>
            <p class="mt-1 text-xs text-amber-700 dark:text-amber-400">{{ t('phoneCalendar.private') }}</p>
          </div>

          <div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button type="button" @click="renew" :disabled="busy"
              class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
              <ArrowPathIcon class="h-4 w-4" :class="{ 'animate-spin': busy }" />
              {{ t('phoneCalendar.renew') }}
            </button>
            <button type="button" @click="turnOff" :disabled="busy"
              class="inline-flex items-center gap-2 rounded-lg border border-danger-300 px-3 py-2 text-sm font-medium text-danger-700 hover:bg-danger-50 disabled:opacity-50 dark:border-danger-800 dark:text-danger-400 dark:hover:bg-danger-950">
              {{ t('phoneCalendar.turnOff') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </fieldset>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowPathIcon, CalendarDaysIcon, CalendarIcon, ClipboardDocumentIcon } from '@heroicons/vue/24/outline'
import { t } from '../i18n'
import { calendarApi, type CalendarFeedLinks } from '../api/calendar'
import { chromeIntentUrl, isAndroidDevice, isAppleDevice, isMobileDevice } from '../utils/calendarLinks'
import { apiErrorMessage } from '../utils/apiError'
import { useToastStore } from '../stores/toast'
import { useDialogStore } from '../stores/dialog'
import { useConnectionStore } from '../stores/connection'

const toast = useToastStore()
const dialog = useDialogStore()
const connection = useConnectionStore()

const feed = ref<CalendarFeedLinks | null>(null)
const loading = ref(true)
const busy = ref(false)
const android = isAndroidDevice()
const mobile = isMobileDevice()

const subscribeOptions = computed(() => {
  if (!feed.value) return []
  const google = { key: 'google', href: feed.value.google, label: t('phoneCalendar.subscribeGoogle'), primary: !isAppleDevice() }
  const apple = { key: 'apple', href: feed.value.webcal, label: t('phoneCalendar.subscribeApple'), primary: isAppleDevice() }
  // Android: in Chrome, as the Google Calendar app ignores the link (the card has the other way too)
  if (android) return [{ key: 'chrome', href: chromeIntentUrl(feed.value.google), label: t('phoneCalendar.subscribeGoogle'), primary: true }]
  if (mobile) return [apple]
  return isAppleDevice() ? [apple, google] : [google, apple]
})

onMounted(async () => {
  try {
    feed.value = await calendarApi.getFeed()
  } catch {
    // offline or an older API: the card stays off
  } finally {
    loading.value = false
  }
  // opened from a schedule's "Add to calendar" help link
  if (window.location.hash === '#phone-calendar') {
    document.getElementById('phone-calendar')?.scrollIntoView({ behavior: 'smooth' })
  }
})

const run = async (action: () => Promise<void>) => {
  busy.value = true
  try {
    await action()
  } catch (e) {
    toast.error(apiErrorMessage(e, t('phoneCalendar.failed')))
  } finally {
    busy.value = false
  }
}

const turnOn = () => run(async () => {
  feed.value = await calendarApi.renewFeed()
})

const renew = () => dialog.confirm({
  title: t('phoneCalendar.renewTitle'),
  message: t('phoneCalendar.renewBody'),
  tone: 'warning',
  confirmLabel: t('phoneCalendar.renew'),
  onConfirm: () => run(async () => {
    feed.value = await calendarApi.renewFeed()
    toast.success(t('phoneCalendar.renewed'))
  }),
})

const turnOff = () => dialog.confirm({
  title: t('phoneCalendar.turnOffTitle'),
  message: t('phoneCalendar.turnOffBody'),
  tone: 'warning',
  confirmLabel: t('phoneCalendar.turnOff'),
  onConfirm: () => run(async () => {
    await calendarApi.disableFeed()
    feed.value = null
  }),
})

const copy = async () => {
  try {
    await navigator.clipboard.writeText(feed.value!.https)
    toast.success(t('phoneCalendar.copied'))
  } catch {
    // no clipboard access: the field is selected so it can be copied by hand
    ;(document.getElementById('feed-url') as HTMLInputElement | null)?.select()
  }
}
</script>
