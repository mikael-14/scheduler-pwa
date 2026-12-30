<template>
  <div class="relative">
    <!-- the people to mention, above the box (it sits at the bottom of the page) -->
    <ul v-if="open" role="listbox" :id="`${inputId}-mentions`" :aria-label="t('mentions.pick')"
      :class="['absolute left-0 right-0 z-30 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900',
        below ? 'top-full mt-1' : 'bottom-full mb-1']">
      <li v-for="(person, index) in items" :key="person.id" role="option" :id="`${inputId}-mention-${index}`"
        :aria-selected="index === active" @mousedown.prevent="pick(person)" @mouseenter="active = index"
        :class="['flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm',
          index === active ? 'bg-primary-50 text-primary-800 dark:bg-primary-500/15 dark:text-primary-200' : 'text-slate-800 dark:text-slate-100']">
        <UserAvatar :name="person.name" :src="person.avatar_url" size="h-6 w-6" />
        <span class="min-w-0 flex-1 truncate">{{ person.name }}</span>
        <span v-if="person.here" class="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">{{ t('mentions.here') }}</span>
      </li>
      <li v-if="!items.length" class="px-2 py-1.5 text-sm text-slate-500">{{ t('mentions.nobody') }}</li>
    </ul>

    <textarea :id="inputId" ref="input" :value="modelValue" :rows="rows" :maxlength="maxlength"
      :placeholder="placeholder" :disabled="disabled" :class="inputClass"
      role="combobox" :aria-expanded="open" :aria-controls="open ? `${inputId}-mentions` : undefined"
      :aria-activedescendant="open && items.length ? `${inputId}-mention-${active}` : undefined" aria-autocomplete="list"
      @input="onInput" @click="detect" @keydown="onKeydown" @blur="close"></textarea>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { t } from '../../i18n'
import { boardApi, type MentionContext, type Mentionable } from '../../api/board'
import { displayToTokens, tokensToDisplay } from '../../utils/mentions'
import UserAvatar from './UserAvatar.vue'

/**
 * A textarea with an @ picker: "@" and part of a name lists the people who may be mentioned where
 * it is written (`context`); picking one writes "@Their Name". The people picked are remembered,
 * and `text()` gives what goes to the API, with their tokens (see utils/mentions).
 */
const props = withDefaults(defineProps<{
  modelValue: string
  /** where it is written; null: no picker */
  context: MentionContext | null
  inputId: string
  placeholder?: string
  maxlength?: number
  rows?: number
  disabled?: boolean
  inputClass?: string
  /** the list under the box instead of above it (a box at the top of a dialog) */
  below?: boolean
  /** grows with the text up to this height (px), then scrolls inside; 0: as rows says */
  maxHeight?: number
}>(), { rows: 1, maxHeight: 0 })

const emit = defineEmits<{ 'update:modelValue': [value: string]; submit: [] }>()

const input = ref<HTMLTextAreaElement | null>(null)
const open = ref(false)
const items = ref<Mentionable[]>([])
const active = ref(0)
/** where the "@" being typed starts */
let start: number | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let seq = 0

/** name → id of the people picked */
const picked = new Map<string, number>()

const fit = () => {
  const el = input.value
  if (!el || !props.maxHeight) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, props.maxHeight)}px`
}

const close = () => {
  clearTimeout(timer)
  seq++
  open.value = false
  items.value = []
  start = null
}

/** The "@part-of-a-name" just before the caret, if any. */
const detect = () => {
  const el = input.value
  if (!el || !props.context || el.selectionStart !== el.selectionEnd) return close()

  const before = el.value.slice(0, el.selectionStart)
  const match = before.match(/(?:^|\s)@([^\s@[\]()]{0,30})$/u)
  if (!match) return close()

  start = el.selectionStart - match[1].length - 1
  const query = match[1]
  const context = props.context
  clearTimeout(timer)
  timer = setTimeout(async () => {
    const mine = ++seq
    try {
      const found = await boardApi.mentionable(context, query)
      if (mine !== seq) return
      items.value = found
      active.value = 0
      open.value = true
    } catch {
      if (mine === seq) close()
    }
  }, 200)
}

const onInput = (event: Event) => {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value)
  fit()
  detect()
}

const pick = async (person: Mentionable) => {
  const el = input.value
  if (!el || start === null) return

  // the name as the token holds it
  const name = person.token.match(/^@\[(.*)\]\(\d+\)$/)?.[1] ?? person.name
  const text = `@${name} `
  const value = el.value.slice(0, start) + text + el.value.slice(el.selectionStart)
  const caret = start + text.length
  picked.set(name, person.id)
  emit('update:modelValue', value)
  close()

  await nextTick()
  el.focus()
  el.setSelectionRange(caret, caret)
  fit()
}

const onKeydown = (event: KeyboardEvent) => {
  if (open.value) {
    if (event.key === 'ArrowDown' && items.value.length) {
      event.preventDefault()
      active.value = (active.value + 1) % items.value.length
      return
    }
    if (event.key === 'ArrowUp' && items.value.length) {
      event.preventDefault()
      active.value = (active.value - 1 + items.value.length) % items.value.length
      return
    }
    if ((event.key === 'Enter' || event.key === 'Tab') && items.value.length && !event.ctrlKey && !event.metaKey) {
      event.preventDefault()
      pick(items.value[active.value])
      return
    }
    if (event.key === 'Escape') {
      // closes the list, not the dialog around it
      event.preventDefault()
      event.stopPropagation()
      close()
      return
    }
  }

  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    emit('submit')
  }
}

defineExpose({
  /** What goes to the API: the picked names as tokens. */
  text: () => displayToTokens(props.modelValue, picked),
  /** Starts from a stored text (editing): its tokens as names; returns what the box shows. */
  load: (body: string | null | undefined) => {
    picked.clear()
    const { text, picked: names } = tokensToDisplay(body)
    names.forEach((id, name) => picked.set(name, id))
    return text
  },
  /** After sending: nobody picked any more. */
  reset: () => {
    picked.clear()
    close()
    nextTick(fit)
  },
  focus: () => input.value?.focus(),
  fit: () => nextTick(fit),
})

onBeforeUnmount(() => clearTimeout(timer))
</script>
