<template>
  <!-- the notices for this day, on top of the thread: a notice lasts, a message scrolls away -->
  <section v-if="notices.length" :aria-label="t('notices.title', { type: typeName, date: dateLabel })"
    class="rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
    <h3 class="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
      <MegaphoneIcon class="h-4 w-4" aria-hidden="true" />
      {{ t('notices.title', { type: typeName, date: dateLabel }) }}
    </h3>

    <ul class="mt-2 space-y-2">
      <li v-for="notice in notices" :key="notice.id"
        class="rounded-lg bg-white/70 px-3 py-2 text-sm text-slate-900 dark:bg-slate-900/40 dark:text-slate-100">
        <!-- read ("Got it"): one line, tap to see it whole -->
        <button v-if="notice.seen && !expanded.has(notice.id)" type="button" @click="expanded.add(notice.id)"
          class="flex w-full items-center gap-2 text-left">
          <CheckCircleIcon class="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" :aria-label="t('notices.seen')" />
          <span class="min-w-0 flex-1 truncate">{{ plainMentions(notice.body) }}</span>
        </button>
        <template v-else>
          <MessageText :body="notice.body" />
          <p class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>{{ notice.user?.name ?? t('messages.unknownAuthor') }} · {{ rangeLabel(notice) }}<template v-if="notice.edited"> · {{ t('messages.edited') }}</template></span>
            <span v-if="notice.seen_by.length" class="inline-flex items-center gap-1">
              <CheckIcon class="h-3.5 w-3.5" aria-hidden="true" />
              {{ t('notices.seenBy', { names: notice.seen_by.map(p => p.name).join(', ') }) }}
            </span>
          </p>
          <div v-if="online" class="mt-2 flex flex-wrap items-center gap-1.5">
            <button v-if="!notice.seen" type="button" @click="gotIt(notice)" :disabled="busy === notice.id"
              class="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-60">
              <CheckIcon class="h-3.5 w-3.5" aria-hidden="true" />
              {{ t('notices.gotIt') }}
            </button>
            <button v-if="notice.can.edit" type="button" @click="emit('edit', notice)"
              class="inline-flex items-center gap-1 rounded-full border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800">
              <PencilSquareIcon class="h-3.5 w-3.5" aria-hidden="true" />
              {{ t('messages.edit') }}
            </button>
            <button v-if="notice.can.delete" type="button" @click="remove(notice)"
              class="inline-flex items-center gap-1 rounded-full border border-danger-200 px-2.5 py-1 text-xs font-medium text-danger-700 hover:bg-danger-50 dark:border-danger-500/40 dark:text-danger-300 dark:hover:bg-danger-500/10">
              <TrashIcon class="h-3.5 w-3.5" aria-hidden="true" />
              {{ t('messages.delete') }}
            </button>
            <button v-if="notice.seen" type="button" @click="expanded.delete(notice.id)"
              class="ml-auto text-xs font-medium text-amber-800 underline dark:text-amber-300">{{ t('notices.collapse') }}</button>
          </div>
        </template>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { CheckCircleIcon, CheckIcon, MegaphoneIcon, PencilSquareIcon, TrashIcon } from '@heroicons/vue/20/solid'
import { t, intlLocale } from '../i18n'
import { boardApi, type DayNotice } from '../api/board'
import { apiErrorMessage } from '../utils/apiError'
import { plainMentions } from '../utils/mentions'
import { useDialogStore } from '../stores/dialog'
import { useToastStore } from '../stores/toast'
import MessageText from './common/MessageText.vue'

const props = defineProps<{
  notices: DayNotice[]
  typeId: number
  typeName: string
  /** the board's day */
  date: string
  online: boolean
}>()

const emit = defineEmits<{ changed: [notice: DayNotice]; removed: [id: number]; edit: [notice: DayNotice] }>()

const dialog = useDialogStore()
const toast = useToastStore()
const busy = ref<number | null>(null)
// read ones the user opened again
const expanded = reactive(new Set<number>())

const dayFormat = () => new Intl.DateTimeFormat(intlLocale(), { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
const dayLabel = (day: string) => dayFormat().format(new Date(`${day}T00:00:00Z`))
const dateLabel = computed(() => dayLabel(props.date))
const rangeLabel = (notice: DayNotice) => (notice.until_date === notice.date
  ? dayLabel(notice.date)
  : t('notices.range', { from: dayLabel(notice.date), until: dayLabel(notice.until_date) }))

const gotIt = async (notice: DayNotice) => {
  busy.value = notice.id
  try {
    emit('changed', await boardApi.seenNotice(props.typeId, notice.id))
    expanded.delete(notice.id)
  } catch (e) {
    toast.error(apiErrorMessage(e, t('notices.saveFailed')))
  } finally {
    busy.value = null
  }
}

const remove = (notice: DayNotice) => dialog.confirm({
  title: t('notices.deleteTitle'),
  message: t('notices.deleteBody'),
  tone: 'danger',
  confirmLabel: t('messages.delete'),
  cancelLabel: t('approvals.cancel'),
  onConfirm: async () => {
    try {
      await boardApi.deleteNotice(props.typeId, notice.id)
      emit('removed', notice.id)
      toast.success(t('notices.deleted'))
    } catch (e) {
      toast.error(apiErrorMessage(e, t('notices.saveFailed')))
      throw e
    }
  },
})
</script>
