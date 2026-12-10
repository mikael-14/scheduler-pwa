<template>
  <!-- deactivated or rejected account: still on the schedules it was on, marked -->
  <span class="inline-flex shrink-0 items-center rounded-full bg-slate-200 px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-slate-600 no-underline dark:bg-slate-700 dark:text-slate-300">
    {{ t('common.inactive') }}
  </span>
</template>

<script setup lang="ts">
import { useI18n } from '../../i18n'

const { t } = useI18n()
</script>
