const states =
  'Andaman and Nicobar Islands|Andhra Pradesh|Arunachal Pradesh|Assam|Bihar|Chandigarh|Chhattisgarh|Dadra and Nagar Haveli and Daman and Diu|Delhi|Goa|Gujarat|Haryana|Himachal Pradesh|Jammu and Kashmir|Jharkhand|Karnataka|Kerala|Ladakh|Lakshadweep|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Puducherry|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal'.split(
    '|',
  )
names.push(
  'Budget mix|फसल मिश्रण',
  'Research|शोध',
  'Soil & photos|मिट्टी और फोटो',
  'Satellite|उपग्रह',
  'Community|समुदाय',
  'Services|सेवाएं',
  'Account|खाता',
  'Admin|प्रबंधन',
  'Notifications|सूचनाएँ',
)
let cfg = {},
  client = null,
  session = null,
  me = null,
  rev = 0,
  dirty = false,
  pending = false,
  saveAttempts = 0,
  timer,
  mode = 'landing',
  last = '',
  captcha = '',
  widget = null
const guestKey = 'km1'
const notice = (v) => ($('#status').textContent = v)
const fail = (e) => {
  notice(e.message || String(e))
  alert(e.message || String(e))
}
async function api(path, data, anon = false) {
  const headers = {}
  if (
    session &&
    client &&
    !anon &&
    session.expires_at * 1000 < Date.now() + 60000
  ) {
    const { data: updated, error } = await client.auth.getSession()
    if (
      error ||
      !updated.session ||
      updated.session.user.id !== session?.user?.id
    )
      throw Error('Sign in again')
    session = updated.session
  }
  if (me && cfg.cloud && !anon && session?.user?.id !== me.uid)
    throw Object.assign(
      Error(
        t(
          'Account changed. Export any unsaved work, then sign in again.|खाता बदला है। डेटा डाउनलोड करके फिर लॉग इन करें।',
        ),
      ),
      { status: 401 },
    )
  if (session && !anon) headers.Authorization = 'Bearer ' + session.access_token
  if (data) headers['Content-Type'] = 'application/json'
  const r = await fetch('/api/' + path, {
    method: data ? 'POST' : 'GET',
    headers,
    body: data ? JSON.stringify(data) : undefined,
    signal: window.AbortSignal?.timeout?.(
      path === 'mandi' ? 150000 : path === 'compare' ? 80000 : 90000,
    ),
  })
  const b = await r.json()
  if (!r.ok && r.status >= 500)
    throw Object.assign(
      Error(
        t(
          'Service temporarily unavailable. Try again later.|सेवा अभी उपलब्ध नहीं है। बाद में फिर कोशिश करें।',
        ),
      ),
      { status: r.status },
    )
  if (!r.ok)
    throw Object.assign(Error(b.detail || 'Service unavailable'), {
      status: r.status,
    })
  return b
}
function save() {
  localStorage.kmTheme = s.theme
  localStorage.kmLang = s.lang
  if (mode !== 'app') return
  const str = JSON.stringify(s)
  if (last === str) return
  last = str
  if (!me) {
    try {
      localStorage.setItem(guestKey, str)
      dirty = false
    } catch {
      last = ''
      dirty = true
      notice(
        t(
          'Storage full. Export your data before leaving.|स्टोरेज भरा है। बाहर जाने से पहले डेटा डाउनलोड करें।',
        ),
      )
      return
    }
    notice(
      t(
        'Private browser demo · saved on this device|ब्राउज़र डेमो · इसी डिवाइस में सहेजा',
      ),
    )
    return
  }
  dirty = true
  saveAttempts = 0
  notice(t('Saving…|सहेज रहे हैं…'))
  clearTimeout(timer)
  timer = setTimeout(sync, 300)
}
async function sync() {
  if (!me || pending || !dirty) return
  pending = true
  const snapshot = last
  try {
    const r = await api('save', { state: JSON.parse(snapshot), rev })
    rev = r.rev
    saveAttempts = 0
    dirty = last !== snapshot
    notice(
      dirty
        ? '…'
        : t('Saved|सहेजा गया') + ' · ' + (cfg.demo ? 'SQLite' : 'Supabase'),
    )
    pending = false
    if (dirty) sync()
  } catch (e) {
    pending = false
    if (
      (!e.status || e.status >= 500) &&
      saveAttempts < 3 &&
      navigator.onLine
    ) {
      clearTimeout(timer)
      timer = setTimeout(sync, 1500 * 2 ** saveAttempts++)
      notice(
        t(
          'Changes pending. Retrying…|बदलाव अभी सहेजे नहीं गए। फिर कोशिश जारी है…',
        ),
      )
      return
    }
    notice(
      t(
        'Unsaved. Export from Account before leaving. |सहेजा नहीं गया। खाता से डाउनलोड करें। ',
      ) + e.message,
    )
  }
}
window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault()
    e.returnValue = ''
  }
})
window.addEventListener('online', sync)
function applyTheme() {
  document.documentElement.dataset.theme = s.theme
  document.documentElement.lang = s.lang
  $('#theme').value = s.theme
  $('#lang').value = s.lang
}
$('#theme').onchange = (e) => {
  s.theme = e.target.value
  applyTheme()
  save()
}
$('#lang').onchange = (e) => {
  s.lang = e.target.value
  applyTheme()
  save()
  mode === 'app' ? render() : mode === 'auth' ? authView(authPage) : landing()
}
function landing() {
  clearChallenge()
  mode = 'landing'
  applyTheme()
  $('nav').innerHTML = ''
  main.innerHTML = `<section class="hero welcome"><div><small>INDIA &nbsp; / &nbsp; FARM PLANNING</small><h1>${t('What should I grow next?|अगली फसल कौन सी लगाऊँ?')}</h1><p>${t('Compare crops, check your costs and plan for a difficult season. Start with your own field.|फसलों की तुलना करें, लागत समझें और खराब मौसम के लिए भी योजना बनाएं।')}</p>${btn('Try the planner →|योजना बनाएं →', 'guest()')} ${cfg.demo ? btn('Local workspace|स्थानीय खाता', 'enter()') : cfg.cloud ? btn('Sign in|लॉग इन', 'authView()') : ''}</div></section>
 <div class="grid">${[
   [
     '01',
     'Plan your land|खेत की योजना',
     'Compare budgets, water needs and split acreage.|बजट, पानी और हिस्सों की तुलना।',
   ],
   [
     '02',
     'Ask in your language|अपनी भाषा में पूछें',
     'Use voice or text. Connected accounts can opt into Gemini.|आवाज या लिखकर पूछें। जुड़े खाते में Gemini वैकल्पिक है।',
   ],
   [
     '03',
     'Track the season|मौसम पर नजर',
     'Record expenses and check forecasts.|खर्च लिखें और मौसम देखें।',
   ],
 ]
   .map(
     ([i, a, b]) =>
       `<article><small>${i}</small><h2>${t(a)}</h2><p>${t(b)}</p></article>`,
   )
   .join('')}</div><p>${t(warning)}</p>`
  $('footer').textContent = cfg.demo
    ? 'Local demo · Email signup and password reset require Supabase. See START.md.'
    : cfg.cloud
      ? 'Supabase connected mode · Sign in for cloud tools'
      : 'Browser-only mode · See README.md for connected setup'
}
function guest() {
  me = null
  online = false
  try {
    s = JSON.parse(localStorage.getItem(guestKey) || 'null') || blank()
    if (!s.farms?.[s.i]) throw Error()
  } catch {
    notice(
      t(
        'The saved browser workspace could not be read. Keep your browser data and restore a backup.|सहेजी योजना नहीं खुली। ब्राउज़र डेटा न हटाएँ।',
      ),
    )
    return
  }
  mode = 'app'
  last = ''
  go(0)
}
async function enter() {
  try {
    me = await api('me')
    rev = me.rev
    s = me.state || blank()
    online = me.ai
    mode = 'app'
    last = me.state ? JSON.stringify(s) : ''
    notice(cfg.demo ? 'Local workspace · SQLite' : 'Supabase')
    go(0)
  } catch (e) {
    if (mode !== 'app') {
      landing()
      if (session)
        $('main').insertAdjacentHTML(
          'afterbegin',
          btn('Sign out|बाहर जाएं', 'logout()'),
        )
    }
    fail(e)
  }
}
async function logout() {
  if (location.protocol === 'file:') return location.reload()
  if (dirty) {
    if (!me) save()
    await sync()
    if (dirty)
      return fail(Error('Export unsaved changes or retry sync before leaving.'))
  }
  if (client && session) {
    const { error } = await client.auth.signOut({ scope: 'local' })
    if (error) return fail(error)
  }
  location.replace(location.origin + '/')
}
function go(i) {
  endVoice()
  page = i === 14 && !me?.admin ? 0 : i
  render()
  scrollTo(0, 0)
}
function render() {
  f = s.farms[s.i]
  if (f.state == null) f.state = ''
  if (!f.id) f.id = crypto.randomUUID?.() || String(Date.now())
  applyTheme()
  save()
  $('nav').innerHTML = names
    .map((n, i) =>
      (i === 14 && !me?.admin) || (i === 15 && !me)
        ? ''
        : btn(n, 'go(' + i + ')', i === page ? 'active' : ''),
    )
    .join('')
  main.innerHTML = [
    home,
    farms,
    planner,
    finance,
    assistant,
    markets,
    diary,
    mix,
    research,
    soil,
    satellite,
    community,
    services,
    account,
    adminPanel,
    centre,
  ][page]()
  if (page === 1)
    main
      .querySelector('form')
      .insertAdjacentHTML('beforebegin', locationPanel())
  if ([0, 5, 10].includes(page))
    main.insertAdjacentHTML('afterbegin', locationPanel())
  if (page === 0)
    main.insertAdjacentHTML('beforeend', reminders() + quickLinks())
  if (page === 0 && f.weather)
    main.insertAdjacentHTML(
      'beforeend',
      heading('Last weather check|पिछला मौसम अपडेट', weatherView(f.weather)),
    )
  if (page === 1)
    main.insertAdjacentHTML(
      'beforeend',
      '<div id="boundaryPanel">' + boundaryPanel() + '</div>',
    )
  if ([0, 1, 3, 13].includes(page))
    main.insertAdjacentHTML('beforeend', reportPanel())
  if (page === 2)
    main.insertAdjacentHTML('beforeend', rotation() + ruleEditor())
  if (page === 3) result()
  if (page === 7) mixResult()
  if (page === 4) main.insertAdjacentHTML('afterbegin', voiceSettings())
  if (page === 5)
    main.insertAdjacentHTML(
      'beforeend',
      '<div id="history">' + historyPanel() + '</div>',
    )
  if (page === 5) {
    drawMarket()
    listWatches()
    if (f.lastCrop) mandi('read')
    if (!f.history?.length) $('#history').hidden = true
  }
  if (page === 6)
    main.insertAdjacentHTML(
      'beforeend',
      calendarView() + schedule() + reminders(),
    )
  if (page === 11 && me) loadBoard()
  if (page === 15 && me) loadCentre()
  if (page === 14 && me?.admin) loadAdmin()
  if (page === 8 && me) loadResearch()
  if (page === 2 && me) loadRanking()
  if (page === 5 && f.weather) $('#forecast').innerHTML = weatherView(f.weather)
  $('footer').innerHTML =
    esc(
      t(
        'Planning estimates only. Verify locally. |केवल अनुमान। स्थानीय पुष्टि करें। ',
      ),
    ) + btn('Exit / Sign out|बाहर जाएं', 'logout()')
}
async function boot() {
  applyTheme()
  if (location.protocol.startsWith('http')) {
    navigator.serviceWorker?.register('/sw.js').catch(() => {})
    try {
      cfg = await api('status')
    } catch {
      notice(
        t('Offline or server unavailable. Guest plans stay in this browser. Reconnect and reload to sign in.|सर्वर नहीं मिला। अतिथि योजना इसी ब्राउज़र में रहेगी। लॉग इन के लिए इंटरनेट जाँचें और पेज फिर खोलें।'),
      )
    }
  }
  if (cfg.cloud) {
    if (!window.supabase) {
      landing()
      notice(
        'Account library unavailable. Use an updated browser and reload the site.',
      )
      return
    }
    client = supabase.createClient(cfg.url, cfg.key, {
      auth: {
        flowType: 'pkce',
        detectSessionInUrl: false,
        storage: {
          getItem: (k) =>
            (k.endsWith('-code-verifier')
              ? localStorage
              : sessionStorage
            ).getItem(k),
          setItem: (k, v) =>
            (k.endsWith('-code-verifier')
              ? localStorage
              : sessionStorage
            ).setItem(k, v),
          removeItem: (k) =>
            (k.endsWith('-code-verifier')
              ? localStorage
              : sessionStorage
            ).removeItem(k),
        },
      },
    })
    client.auth.onAuthStateChange((event, v) => {
      session = v
      if (event === 'SIGNED_OUT' && me && !dirty) location.replace('/')
    })
    if (
      await finishLink(
        new URLSearchParams(location.search),
        new URLSearchParams(location.hash.slice(1)),
      )
    )
      return
    session = (await client.auth.getSession()).data.session
    if (session) return enter()
  }
  landing()
}
boot().catch(fail)
