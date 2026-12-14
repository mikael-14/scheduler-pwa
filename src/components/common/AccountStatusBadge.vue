<template>
  <span :class="['inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium', style.badge]">
    <component :is="style.icon" class="h-3.5 w-3.5" aria-hidden="true" />
    {{ t(`users.status_${status}`) }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { NoSymbolIcon } from '@heroicons/vue/20/solid'
import { t } from '../../i18n'
import type { AccountStatus } from '../../api/users'
import { STATUS_STYLE } from '../../utils/statusStyle'

/** The state of someone's account, in the colours of the schedule statuses. */
const props = defineProps<{ status: AccountStatus }>()

const style = computed(() => props.status === 'inactive'
  ? { icon: NoSymbolIcon, badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' }
  : STATUS_STYLE[props.status])
</script>
