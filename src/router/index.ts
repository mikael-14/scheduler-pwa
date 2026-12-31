import { createRouter as createVueRouter, createWebHistory, type Router } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const routes = [
  { path: '/', name: 'Home', component: () => import('../views/Home.vue') },
  { path: '/login', name: 'Login', component: () => import('../views/Login.vue') },
  { path: '/register', name: 'Register', component: () => import('../views/Register.vue') },
  { path: '/forgot-password', name: 'ForgotPassword', component: () => import('../views/ForgotPassword.vue'), meta: { public: true } },
  // opened from the email; works whoever is signed in on this device (the reset signs everyone out)
  { path: '/reset-password', name: 'ResetPassword', component: () => import('../views/ResetPassword.vue'), meta: { public: true } },
  // "confirm your email": the emailed link (works signed in or not, on any device), and the
  // waiting screen of a signed-in account whose email is not confirmed yet
  { path: '/verify-email', name: 'VerifyEmail', component: () => import('../views/VerifyEmail.vue'), meta: { public: true } },
  // schedules: the same permissions as their API calls (e.g. an Externo, who only joins, never
  // lands on the booking form); what can be done with each schedule comes from the API (`can`)
  { path: '/calendar', name: 'Calendar', component: () => import('../views/CalendarView.vue'), meta: { requiresAuth: true, permissions: ['view_any_schedule'] } },
  // the two calendars of before ("My agenda" is now the "Only mine" filter)
  { path: '/agenda/', redirect: '/calendar' },
  { path: '/my-agenda/', redirect: '/calendar' },
  { path: '/schedules/new', name: 'ScheduleNew', component: () => import('../views/ScheduleForm.vue'), meta: { requiresAuth: true, permissions: ['create_schedule'] } },
  { path: '/schedules/:id', name: 'ScheduleDetail', component: () => import('../views/ScheduleDetail.vue'), meta: { requiresAuth: true, permissions: ['view_schedule'] } },
  // a type's day board: the messages, pins and reports shared by everyone on its schedules that day
  { path: '/board/:typeId(\\d+)/:date(\\d{4}-\\d{2}-\\d{2})', name: 'DayBoard', component: () => import('../views/DayBoard.vue'), meta: { requiresAuth: true, permissions: ['view_schedule'] } },
  { path: '/schedules/:id/edit', name: 'ScheduleEdit', component: () => import('../views/ScheduleForm.vue'), meta: { requiresAuth: true, permissions: ['update_schedule'] } },
  // managing schedule types: each page needs all its permissions (the API checks them again)
  { path: '/schedule-types', name: 'ScheduleTypes', component: () => import('../views/ScheduleTypes.vue'), meta: { requiresAuth: true, permissions: ['view_any_schedule_type'] } },
  { path: '/schedule-types/new', name: 'ScheduleTypeNew', component: () => import('../views/ScheduleTypeForm.vue'), meta: { requiresAuth: true, permissions: ['view_any_schedule_type', 'create_schedule_type'] } },
  { path: '/schedule-types/:id/edit', name: 'ScheduleTypeEdit', component: () => import('../views/ScheduleTypeForm.vue'), meta: { requiresAuth: true, permissions: ['view_schedule_type', 'update_schedule_type'] } },
  { path: '/approvals', name: 'Approvals', component: () => import('../views/Approvals.vue'), meta: { requiresAuth: true, requiresApprover: true } },
  // everyone's accounts: only view_any_user (view_owned_user is not enough)
  { path: '/users', name: 'Users', component: () => import('../views/Users.vue'), meta: { requiresAuth: true, permissions: ['view_any_user'] } },
  { path: '/users/:id(\\d+)', name: 'UserDetail', component: () => import('../views/UserDetail.vue'), meta: { requiresAuth: true, permissions: ['view_any_user'] } },
  { path: '/notifications', name: 'Notifications', component: () => import('../views/Notifications.vue'), meta: { requiresAuth: true } },
  { path: '/profile', name: 'Profile', component: () => import('../views/Profile.vue'), meta: { requiresAuth: true } },
  { path: '/settings', name: 'Settings', component: () => import('../views/Settings.vue'), meta: { requiresAuth: true } },
  // for anyone: it may ask whether to switch to the account of a sign-in not started here
  { path: '/auth/callback', name: 'SocialCallback', component: () => import('../views/SocialCallback.vue'), meta: { public: true } },
  { path: '/pending-approval', name: 'PendingApproval', component: () => import('../views/PendingApproval.vue'), meta: { requiresAuth: true } },
  { path: '/connection-problem', name: 'ConnectionProblem', component: () => import('../views/ConnectionProblem.vue'), meta: { requiresAuth: true } },
  // the plain install page (public/install.html), for anyone: /install lands here when the server
  // hands it to the app (dev server); Apache serves install.html directly (.htaccess)
  {
    path: '/install',
    name: 'Install',
    component: { render: () => null },
    meta: { public: true },
    beforeEnter: () => {
      window.location.replace('/install.html')
      return false
    },
  }]

export default function createRouter(): Router {
  const router = createVueRouter({
    history: createWebHistory(),
    routes,
  })

  router.beforeEach((to, from, next) => {
    const authStore = useAuthStore()
    const isAuthenticated = authStore.isAuthenticated()

    // password reset pages: for anyone, signed in or not
    if (to.meta.public) {
      return next()
    }

    if (to.meta.requiresAuth && !isAuthenticated) {
      return next({ name: 'Login', query: { redirect: to.fullPath } })
    }

    if (isAuthenticated) {
      // Signed in, but the account has not been loaded yet (no connection): not "pending",
      // just unknown. Wait on the retry screen, keeping the session and the wanted page.
      if (authStore.isUserUnknown()) {
        return to.name === 'ConnectionProblem'
          ? next()
          : next({ name: 'ConnectionProblem', query: { redirect: to.fullPath } })
      }
      if (to.name === 'ConnectionProblem') {
        return next({ name: 'Home' })
      }

      const isApproved = authStore.isApproved()

      // Redirect logged-in users from login/register
      if (to.name === 'Login' || to.name === 'Register') {
        return next({ name: 'Home' })
      }

      // The email comes first (accounts made with a password): only the verify screen until
      // it is confirmed; then the approval, as before
      if (!authStore.isEmailVerified()) {
        return next({ name: 'VerifyEmail' })
      }

      // If the user is authenticated but not approved, they should only be able
      // to see the 'PendingApproval' page. Redirect them there from any other page.
      if (!isApproved && to.name !== 'PendingApproval') {
        return next({ name: 'PendingApproval' })
      }

      // If an approved user somehow lands on the pending page, redirect them home.
      if (isApproved && to.name === 'PendingApproval') {
        return next({ name: 'Home' })
      }

      // Approval screen: only for people who can approve (the API enforces it as well)
      if (to.meta.requiresApprover && !authStore.canApprove()) {
        return next({ name: 'Home' })
      }

      // pages that need permissions: all of them
      const needed = (to.meta.permissions as string[] | undefined) ?? []
      if (needed.some((name) => !authStore.can(name))) {
        return next({ name: 'Home' })
      }

      // If we've reached this point, the user is either approved and can go anywhere,
      // or they are unapproved and are correctly on the PendingApproval page.
      return next()
    }

    // For unauthenticated users
    next()
  })

  return router
}
