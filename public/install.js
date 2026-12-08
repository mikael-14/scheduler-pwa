// Install page of the PWA (public/install.html): shows the install button when the browser can
// install, "already installed" when it is, and instructions otherwise (iPhone, other browsers).
// Same rules as src/utils/install.ts, without Vue so the page stays a plain file.
(function () {
  var en = {
    title: 'Install Scheduler',
    lead: 'Keep the app on your home screen and open it like any other app.',
    checking: 'Checking…',
    install: 'Install app',
    continue: 'Continue in the browser',
    installed: 'The app is already installed',
    installedText: 'Open it from the icon on your home screen or desktop.',
    open: 'Open app',
    iosTitle: 'On iPhone / iPad:',
    ios1: 'Tap the Share button (square with an up arrow).',
    ios2: 'Choose "Add to Home Screen".',
    ios3: 'Tap "Add".',
    androidTitle: 'On Android:',
    android1: 'Open the browser menu (⋮).',
    android2: 'Choose "Install app" or "Add to Home screen".',
    desktop: 'If the app is already installed, open it from its shortcut. Otherwise use the install icon in the address bar or the browser menu → "Install". If there is none, open this page in Chrome or Edge.'
  }

  // the language picked in the app (Portuguese by default, as in src/i18n)
  try {
    if (localStorage.getItem('language') === 'en') {
      document.documentElement.lang = 'en'
      document.title = en.title
      document.querySelectorAll('[data-t]').forEach(function (el) {
        var key = el.getAttribute('data-t')
        if (en[key]) el.textContent = en[key]
      })
    }
  } catch (e) { /* storage unavailable: keep Portuguese */ }

  var states = ['checking', 'prompt', 'installed', 'manual']
  function show(name) {
    states.forEach(function (s) { document.getElementById('state-' + s).hidden = s !== name })
  }

  var agent = navigator.userAgent
  // iPadOS presents itself as a Mac, but with a touch screen
  var ios = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)
  var android = /Android/i.test(agent)
  var deferredPrompt = null
  var decided = false

  function installed() { decided = true; show('installed') }
  function manual() {
    if (decided) return
    decided = true
    document.getElementById('manual-ios').hidden = !ios
    document.getElementById('manual-android').hidden = ios || !android
    document.getElementById('manual-desktop').hidden = ios || android
    show('manual')
  }

  // opened as the installed app
  if (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true) {
    installed()
    return
  }

  // Chrome / Edge / Samsung Internet: the browser's own install dialog, opened from the button
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault()
    deferredPrompt = event
    decided = true
    show('prompt')
  })
  window.addEventListener('appinstalled', installed)

  document.getElementById('install-button').addEventListener('click', function () {
    if (!deferredPrompt) return manual()
    var event = deferredPrompt
    deferredPrompt = null // usable once
    event.prompt()
    event.userChoice.then(function (choice) {
      if (choice.outcome === 'accepted') installed()
    })
  })

  // Chrome can tell from a tab that the app is installed (manifest's related_applications)
  if (navigator.getInstalledRelatedApps) {
    navigator.getInstalledRelatedApps().then(function (apps) {
      if (apps.some(function (app) { return app.platform === 'webapp' })) installed()
    }).catch(function () {})
  }

  // iPhone / iPad never get a dialog; elsewhere wait a moment for the event, then explain
  // (Chrome does not fire it when the app is already installed, hence the "if installed" line)
  if (ios) manual()
  else setTimeout(manual, 2500)

  // the app's service worker, so the page itself is installable even before the app was opened
  // (in production only: the dev server serves its own worker, registered by the app)
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.getRegistration('/').then(function (registration) {
      if (registration) return
      return fetch('/sw.js', { method: 'HEAD' }).then(function (response) {
        if (response.ok && /javascript/.test(response.headers.get('content-type') || '')) {
          return navigator.serviceWorker.register('/sw.js', { scope: '/' })
        }
      })
    }).catch(function () {})
  }
})()
