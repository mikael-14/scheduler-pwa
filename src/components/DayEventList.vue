<template>
  <ul class="space-y-1.5">
    <li v-for="event in events" :key="event.id">
      <button type="button"
        :class="['flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-sm shadow-sm transition-transform active:scale-[0.98]', getEventStatusClass(event.status)]"
        @click.stop="emit('open', event.id)">
        <span class="mt-px w-12 shrink-0 text-xs font-semibold tabular-nums opacity-80">{{ event.allDay ? t('schedule.allDay') : event.time }}</span>
        <span class="min-w-0 flex-1">
          <span class="flex items-center gap-2">
            <!-- the type's colour, as in the form (the background is the status) -->
            <span v-if="event.typeColor" class="h-2.5 w-2.5 shrink-0 rounded-full ring-[1.5px] ring-white/90"
              :style="{ backgroundColor: event.typeColor }"></span>
            <span class="truncate font-bold">{{ event.label ?? event.title }}</span>
          </span>
          <!-- who goes, one per line -->
          <span v-for="(name, index) in event.names ?? []" :key="index" class="block truncate text-xs font-medium opacity-90">{{ name }}</span>
        </span>
      </button>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { getEventStatusClass } from './common/eventstatus'
import { t } from '../i18n'
import type { DayEntry } from '../utils/calendarDays'

defineProps<{ events: DayEntry[] }>()

const emit = defineEmits<{ open: [id: string] }>()
</script>
