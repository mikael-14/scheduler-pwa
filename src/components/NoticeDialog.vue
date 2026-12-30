<template>
  <Teleport to="body">
    <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="opacity-0"
      leave-active-class="transition duration-150 ease-in" leave-to-class="opacity-0">
      <div v-if="open" class="fixed inset-0 z-[105] flex items-end justify-center p-4 sm:items-center" @keydown.esc="close">
        <div class="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" @click="close"></div>

        <!-- a bottom sheet on phones, a centred card from sm up -->
        <form role="dialog" aria-modal="true" :aria-labelledby="titleId" @submit.prevent="save"
          class="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl ring-1 ring-black/5 dark:bg-slate-800 dark:ring-white/10">
          <div class="flex items-start gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-500/15">
              <MegaphoneIcon class="h-5 w-5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            </div>
            <div class="min-w-0 flex-1">
              <h3 :id="titleId" class="text-base font-semibold text-slate-900 dark:text-white">
                {{ notice ? t('notices.editTitle') : t('notices.newTitle', { type: typeName }) }}
              </h3>
              <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">{{ t('notices.help') }}</p>
            </div>
          </div>

          <div class="mt-5 grid grid-cols-2 gap-3">
            <label class="block text-sm font-medium text-slate-700 dark:text-slate-300">
              {{ t('notices.for') }}
              <input v-model="date" type="date" required :min="minDate" :disabled="busy" :class="fieldClass" />
              <span class="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">{{ dayHint }}</span>
            </label>
            <label class="block text-sm font-medium text-slate-700 dark:text-slate-300">
              {{ t('notices.until') }}
              <input v-model="until" type="date" :min="date" :max="maxUntil" :disabled="busy" :class="fieldClass" />
              <span class="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">{{ t('notices.untilHelp') }}</span>
            </label>
          </div>

          <label class="mt-4 block text-sm font-medium text-slate-700 dark:text-slate-300" :for="bodyId">{{ t('notices.text') }}</label>
          <MentionTextarea ref="box" v-model="body" :context="mentionContext" :input-id="bodyId" below
            :rows="4" :maxlength="MAX_LENGTH" :disabled="busy" :placeholder="t('notices.placeholder')"
            :input-class="fieldClass" @submit="save" />
          <span class="mt-1 flex justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{{ t('mentions.hint') }}</span>
            <span>{{ body.length }}/{{ MAX_LENGTH }}</span>
          </span>

          <div class="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" @click="close" :disabled="busy"
              class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700">
              {{ t('common.cancel') }}
            </button>
            <button type="submit" :disabled="busy || !body.trim() || !date"
              class="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-amber-500 disabled:opacity-60">
              <ArrowPathIcon v-if="busy" class="h-4 w-4 animate-spin" aria-hidden="true" />
              {{ notice ? t('notices.save') : t('notices.leave') }}
            </button>
          </div>
        </form>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowPathIcon, MegaphoneIcon } from '@heroicons/vue/20/solid'
import { t, intlLocale } from '../i18n'
import { boardApi, type DayNotice } from '../api/board'
import { apiErrorMessage } from '../utils/apiError'
import { useToastStore } from '../stores/toast'
import MentionTextarea from './common/MentionTextarea.vue'

/**
 * Leave (or edit) a notice for the people going on a type's schedules: for one day, by default
 * the day after the one it is left from (most notices are for the next shift), or until a later
 * day. Whoever is confirmed for one of those days is told; anyone confirmed later, then.
 */
const props = defineProps<{
  open: boolean
  typeId: number
  typeName: string
  /** the day the form starts on */
  defaultDate: string
  /** today on the server: the earliest day */
  today: string
  maxDays: number
  /** editing this one */
  notice?: DayNotice | null
}>()

const emit = defineEmits<{ close: []; saved: [notice: DayNotice] }>()

const MAX_LENGTH = 2000
const titleId = 'notice-dialog-title'
const bodyId = 'notice-dialog-body'
const toast = useToastStore()

const date = ref('')
const until = ref('')
const body = ref('')
const busy = ref(false)
const box = ref<InstanceType<typeof MentionTextarea> | null>(null)

// a notice that already started keeps its first day
const minDate = computed(() => (props.notice && props.notice.date < props.today ? props.notice.date : props.today))

const addDays = (day: string, days: number) => {
  const value = new Date(`${day}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}
const maxUntil = computed(() => (date.value ? addDays(date.value, props.maxDays - 1) : undefined))

/** "Tomorrow, Sat 27 Dec" under the date. */
const dayHint = computed(() => {
  if (!date.value) return ''
  const label = new Intl.DateTimeFormat(intlLocale(), { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
    .format(new Date(`${date.value}T00:00:00Z`))
  if (date.value === props.today) return `${t('messages.today')}, ${label}`
  if (date.value === addDays(props.today, 1)) return `${t('notices.tomorrow')}, ${label}`
  return label
})

const mentionContext = computed(() => ({ typeId: props.typeId, date: date.value || props.defaultDate }))

watch(() => props.open, async (open) => {
  if (!open) return
  const notice = props.notice
  date.value = notice?.date ?? (props.defaultDate < props.today ? props.today : props.defaultDate)
  until.value = notice && notice.until_date !== notice.date ? notice.until_date : ''
  await nextTick()
  body.value = notice ? box.value?.load(notice.body) ?? notice.body : (box.value?.load('') ?? '')
  box.value?.focus()
}, { immediate: true })

// "until" never before the first day
watch(date, (value) => {
  if (until.value && value && until.value < value) until.value = ''
})

const close = () => {
  if (!busy.value) emit('close')
}

const save = async () => {
  if (busy.value || !body.value.trim() || !date.value) return

  busy.value = true
  try {
    const input = { date: date.value, until_date: until.value || null, body: box.value?.text() ?? body.value }
    const saved = props.notice
      ? await boardApi.updateNotice(props.typeId, props.notice.id, input)
      : await boardApi.postNotice(props.typeId, input)
    toast.success(props.notice ? t('notices.updated') : t('notices.left'))
    emit('saved', saved)
  } catch (e) {
    toast.error(apiErrorMessage(e, t('notices.saveFailed')))
  } finally {
    busy.value = false
  }
}

const fieldClass = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-white'
</script>
