<template>
  <div :class="{ 'dark': isDark }">
    <div
      class="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans selection:bg-primary-500/30">
      <!-- Desktop Sidebar -->
      <aside v-if="authStore.isAuthenticated() && authStore.isApproved()"
        class="fixed inset-y-0 left-0 z-50 hidden w-64 flex-col bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div class="flex h-16 items-center border-b border-slate-200 px-6 dark:border-slate-800">
          <router-link to="/" class="flex items-center gap-2 font-bold text-primary-600 dark:text-primary-500">
            <img src="/img/icons/icon-192x192.png" alt="" class="h-8 w-8 rounded-lg" />
            <span>{{ t('app.name') }}</span>
          </router-link>
        </div>
        <nav class="flex-1 overflow-y-auto p-4 space-y-1">
          <NavItem to="/" icon="HomeIcon">{{ t('nav.home') }}</NavItem>
          <NavItem v-if="authStore.can('view_any_schedule')" to="/calendar" icon="CalendarDaysIcon">{{ t('nav.calendar') }}</NavItem>
          <NavItem v-if="authStore.canApprove()" to="/approvals" icon="CheckBadgeIcon" :badge="badges.pendingApprovals">{{ t('nav.approvals') }}</NavItem>
          <NavItem v-if="authStore.can('view_any_user')" to="/users" icon="UserGroupIcon" :badge="badges.pendingUsers">{{ t('nav.users') }}</NavItem>
          <NavItem v-if="authStore.can('view_any_schedule_type')" to="/schedule-types" icon="TagIcon">{{ t('nav.scheduleTypes') }}</NavItem>
          <NavItem to="/notifications" icon="BellIcon" :badge="badges.unreadNotifications">{{ t('nav.notifications') }}</NavItem>
          <NavItem to="/profile" icon="UserIcon">{{ t('nav.profile') }}</NavItem>
          <NavItem to="/settings" icon="Cog6ToothIcon">{{ t('nav.settings') }}</NavItem>
        </nav>
        <div class="space-y-1 border-t border-slate-200 p-4 dark:border-slate-800">
          <InstallButton variant="nav" />
          <button @click="logout"
            class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100">
            <ArrowRightOnRectangleIcon class="h-5 w-5" />
            {{ t('nav.logout') }}
          </button>
        </div>
      </aside>

      <!-- Top Bar -->
      <header v-if="authStore.isAuthenticated() && authStore.isApproved()"
        class="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 ">
        <button @click="isMobileMenuOpen = true" class="text-slate-500 dark:text-slate-400">
          <Bars3Icon class="h-8 w-8" />
        </button>
        <router-link to="/"
          class="text-lg font-bold text-primary-600 dark:text-primary-500 lg:hidden">{{ t('app.name') }}</router-link>
        <div class="flex items-center gap-2">
          <ConnectionStatus />
          <div
            class="relative flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 text-sm text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <button type="button" @click="languageMenuOpen = !languageMenuOpen"
              class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              :aria-label="t('nav.changeLanguage')">
              <GlobeAltIcon class="h-5 w-5" />
            </button>
            <div v-if="languageMenuOpen"
              class="absolute right-0 top-full z-50 mt-2 w-40 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
              <template v-for="option in languageOptions" :key="option.value">
                <button type="button" @click="selectLanguage(option.value)"
                  class="flex w-full items-center justify-between gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
                  <span>{{ option.label }}</span>
                  <span v-if="selectedLanguage === option.value" class="text-primary-600 dark:text-primary-400">✓</span>
                </button>
              </template>
            </div>
          </div>
          <button class="p-2 text-slate-500 dark:text-slate-400" @click="toggleDarkMode">
            <component :is="isDark ? SunIcon : MoonIcon" class="h-5 w-5" />
          </button>
          <router-link to="/profile"
            class="h-8 w-8 overflow-hidden rounded-full border border-slate-200 dark:border-slate-700">
            <UserAvatar :name="user?.name || t('nav.defaultAvatarName')" :src="user?.avatar_url" size="h-8 w-8" />
          </router-link>
        </div>
      </header>

      <!-- Mobile Menu Overlay -->
      <div v-if="isMobileMenuOpen" class="fixed inset-0 z-[60] lg:hidden">
        <div class="fixed inset-0 bg-slate-900/50 backdrop-blur-sm" @click="isMobileMenuOpen = false"></div>
        <nav v-if="authStore.isAuthenticated() && authStore.isApproved()" class="fixed inset-y-0 left-0 w-64 bg-white p-4 dark:bg-slate-900">
          <div class="flex items-center justify-between mb-8">
            <router-link to="/" class="flex items-center gap-2 font-bold text-primary-600 dark:text-primary-500"
              @click="isMobileMenuOpen = false">
              <img src="/img/icons/icon-192x192.png" alt="" class="h-7 w-7 rounded-lg" />
              <span>{{ t('app.name') }}</span>
            </router-link>
            <button @click="isMobileMenuOpen = false" class="text-slate-500">
              <XMarkIcon class="h-6 w-6" />
            </button>
          </div>
          <div class="space-y-1">
            <NavItem to="/" icon="HomeIcon" @click="isMobileMenuOpen = false">{{ t('nav.home') }}</NavItem>
            <NavItem v-if="authStore.can('view_any_schedule')" to="/calendar" icon="CalendarDaysIcon" @click="isMobileMenuOpen = false">{{ t('nav.calendar') }}</NavItem>
            <NavItem v-if="authStore.canApprove()" to="/approvals" icon="CheckBadgeIcon" :badge="badges.pendingApprovals" @click="isMobileMenuOpen = false">{{ t('nav.approvals') }}</NavItem>
            <NavItem v-if="authStore.can('view_any_user')" to="/users" icon="UserGroupIcon" :badge="badges.pendingUsers" @click="isMobileMenuOpen = false">{{ t('nav.users') }}</NavItem>
            <NavItem v-if="authStore.can('view_any_schedule_type')" to="/schedule-types" icon="TagIcon" @click="isMobileMenuOpen = false">{{ t('nav.scheduleTypes') }}</NavItem>
            <NavItem to="/notifications" icon="BellIcon" :badge="badges.unreadNotifications" @click="isMobileMenuOpen = false">{{ t('nav.notifications') }}</NavItem>
            <NavItem to="/profile" icon="UserIcon" @click="isMobileMenuOpen = false">{{ t('nav.profile') }}</NavItem>
            <NavItem to="/settings" icon="Cog6ToothIcon" @click="isMobileMenuOpen = false">{{ t('nav.settings') }}</NavItem>
          </div>
          <div class="absolute bottom-4 left-4 right-4 space-y-1 border-t border-slate-200 pt-4 dark:border-slate-800">
            <InstallButton variant="nav" @done="isMobileMenuOpen = false" />
            <button @click="logout"
              class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
              <ArrowRightOnRectangleIcon class="h-5 w-5" />
              {{ t('nav.logout') }}
            </button>
          </div>
        </nav>
      </div>

      <!-- Main Content Area -->
      <main :class="authStore.isAuthenticated() ? 'lg:pl-64' : ''">
        <div class="mx-auto max-w-7xl px-4 pt-4 pb-24 sm:px-6 sm:pt-8 lg:px-8 lg:pb-8">
          <!-- push wanted but not working on this device: offer to fix it -->
          <PushPrompt v-if="authStore.isAuthenticated() && authStore.isApproved()" />
          <router-view />
        </div>
      </main>

      <!-- Mobile Bottom Navigation (Optional but often better for PWAs) -->
      <nav v-if="authStore.isAuthenticated() && authStore.isApproved()"
        class="fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t border-slate-200 bg-white px-2 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
        <router-link to="/" class="flex flex-col items-center gap-1"
          :class="isActive('/') ? 'text-primary-600 dark:text-primary-500' : 'text-slate-500 dark:text-slate-400'">
          <HomeIcon class="h-6 w-6" />
          <span class="text-[10px] font-medium">{{ t('nav.home') }}</span>
        </router-link>
        <router-link v-if="authStore.can('view_any_schedule')" to="/calendar" class="flex flex-col items-center gap-1"
          :class="isActive('/calendar') ? 'text-primary-600 dark:text-primary-500' : 'text-slate-500 dark:text-slate-400'">
          <CalendarDaysIcon class="h-6 w-6" />
          <span class="text-[10px] font-medium">{{ t('nav.calendar') }}</span>
        </router-link>
        <!-- approvers: their approvals (with what is waiting); everyone else: their profile -->
        <router-link v-if="authStore.canApprove()" to="/approvals" class="flex flex-col items-center gap-1"
          :class="isActive('/approvals') ? 'text-primary-600 dark:text-primary-500' : 'text-slate-500 dark:text-slate-400'">
          <span class="relative"><CheckBadgeIcon class="h-6 w-6" /><span v-if="badges.pendingApprovals" class="absolute -right-1.5 -top-1 min-w-[1rem] rounded-full bg-danger-500 px-1 text-center text-[10px] font-semibold leading-4 text-white">{{ badges.pendingApprovals > 9 ? '9+' : badges.pendingApprovals }}</span></span>
          <span class="text-[10px] font-medium">{{ t('nav.approvals') }}</span>
        </router-link>
        <router-link v-else to="/profile" class="flex flex-col items-center gap-1"
          :class="isActive('/profile') ? 'text-primary-600 dark:text-primary-500' : 'text-slate-500 dark:text-slate-400'">
          <UserIcon class="h-6 w-6" />
          <span class="text-[10px] font-medium">{{ t('nav.profile') }}</span>
        </router-link>
        <router-link to="/notifications" class="flex flex-col items-center gap-1"
          :class="isActive('/notifications') ? 'text-primary-600 dark:text-primary-500' : 'text-slate-500 dark:text-slate-400'">
          <span class="relative"><BellIcon class="h-6 w-6" /><span v-if="badges.unreadNotifications" class="absolute -right-1.5 -top-1 min-w-[1rem] rounded-full bg-danger-500 px-1 text-center text-[10px] font-semibold leading-4 text-white">{{ badges.unreadNotifications > 9 ? '9+' : badges.unreadNotifications }}</span></span>
          <span class="text-[10px] font-medium">{{ t('nav.notifications') }}</span>
        </router-link>
        <router-link to="/settings" class="flex flex-col items-center gap-1"
          :class="isActive('/settings') ? 'text-primary-600 dark:text-primary-500' : 'text-slate-500 dark:text-slate-400'">
          <Cog6ToothIcon class="h-6 w-6" />
          <span class="text-[10px] font-medium">{{ t('nav.settings') }}</span>
        </router-link>
      </nav>
    </div>
  </div>
  <ToastContainer />
  <AppDialog />
</template>

<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useDark, useEventListener, useIntervalFn } from '@vueuse/core'
import { useBadgesStore } from './stores/badges'
import { useToastStore } from './stores/toast'
import {
  HomeIcon,
  CalendarDaysIcon,
  CheckBadgeIcon,
  UserIcon,
  BellIcon,
  Cog6ToothIcon,
  Bars3Icon,
  XMarkIcon,
  ArrowRightOnRectangleIcon,
  SunIcon,
  MoonIcon,
  GlobeAltIcon
} from '@heroicons/vue/24/outline'
import NavItem from './components/common/NavItem.vue'
import ToastContainer from './components/common/ToastContainer.vue'
import AppDialog from './components/common/AppDialog.vue'
import InstallButton from './components/common/InstallButton.vue'
import PushPrompt from './components/common/PushPrompt.vue'
import ConnectionStatus from './components/common/ConnectionStatus.vue'
import UserAvatar from './components/common/UserAvatar.vue'
import { t, locale, chooseDeviceLocale } from './i18n'


const authStore = useAuthStore()
const badges = useBadgesStore()

// Menu counters: after every page change (reading or deciding updates them), and every minute
// while the app is on screen
const BADGES_EVERY_MS = 60_000
useRouter().afterEach(() => badges.refresh())
useIntervalFn(() => {
  if (document.visibilityState === 'visible') badges.refresh()
}, BADGES_EVERY_MS)
// a push arrived (see public/push-sw.js): a new notification or decision to count
navigator.serviceWorker?.addEventListener('message', (event) => {
  if (event.data?.type === 'push') badges.refresh()
})

// Back online, or back on screen: count again, and say so when notifications came in meanwhile
// (a push may never have reached a phone that was off; the list always has them)
const catchUp = async () => {
  if (document.visibilityState !== 'visible' || !navigator.onLine) return
  const before = badges.unreadNotifications
  await badges.refresh()
  const now = badges.unreadNotifications
  if (now > before && route.name !== 'Notifications') {
    useToastStore().info(t('notifications.catchUp', { count: now }))
  }
}
useEventListener(window, 'online', catchUp)
useEventListener(document, 'visibilitychange', catchUp)
const user = computed(() => authStore.user)
const router = useRouter()
const route = useRoute()
// same rule as the side menu (NavItem): home only on itself, other pages on their whole section
const isActive = (to: string) => (to === '/' ? route.path === '/' : route.path.startsWith(to))
const isMobileMenuOpen = ref(false)
// a new page closes the phone menu, however it was reached (its backdrop would cover the page)
router.afterEach(() => (isMobileMenuOpen.value = false))
const languageMenuOpen = ref(false)
const selectedLanguage = computed(() => locale.value)
const languageOptions: Array<{ value: 'pt' | 'en'; label: string }> = [
  { value: 'pt', label: 'Português' },
  { value: 'en', label: 'English' }
]

// Only this device, until sign-out: other sessions keep their language, and notifications and
// email keep the profile language (changed on the Profile page)
const selectLanguage = (language: 'pt' | 'en') => {
  languageMenuOpen.value = false
  chooseDeviceLocale(language)
}

const isDark = useDark()

const THEME_KEY = 'theme'

const toggleDarkMode = () => {
  isDark.value = !isDark.value
  try {
    localStorage.setItem(THEME_KEY, isDark.value ? 'dark' : 'light')
  } catch (e) {
    /* ignore storage errors */
  }
  document.documentElement.classList.toggle('dark', isDark.value)
}

// the browser tab follows the language too (index.html only has the English name)
watch(locale, () => (document.title = t('app.name')), { immediate: true })

watch(isDark, (val) => {
  document.documentElement.classList.toggle('dark', val)
})

const logout = async () => {
  // close the phone menu first: once signed out its drawer is gone, but its grey backdrop stayed
  isMobileMenuOpen.value = false
  await authStore.logout(router)
}

onMounted(() => {
  badges.refresh()

  // Initialize theme: prefer saved value, else use system preference
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'dark' || stored === 'light') {
      isDark.value = stored === 'dark'
    } else if (window.matchMedia) {
      isDark.value = window.matchMedia('(prefers-color-scheme: dark)').matches
    }
  } catch (e) {
    if (window.matchMedia) {
      isDark.value = window.matchMedia('(prefers-color-scheme: dark)').matches
    }
  }

  document.documentElement.classList.toggle('dark', isDark.value)

  // signed-out visitors go to the login page, except on the pages meant for them (register, password reset)
  const current = router.currentRoute.value
  if (!authStore.isAuthenticated() && current.path !== '/login' && current.path !== '/register' && !current.meta.public) {
    router.push('/login')
  }
})
</script>

<style>
@import './styles/tailwind.css';

body {
  @apply antialiased;
}

/* Custom scrollbar for Filament style */
::-webkit-scrollbar {
  width: 5px;
}

::-webkit-scrollbar-track {
  @apply bg-transparent;
}

::-webkit-scrollbar-thumb {
  @apply bg-slate-300 dark:bg-slate-700 rounded-full;
}
</style>