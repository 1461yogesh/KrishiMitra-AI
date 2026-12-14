function adminPanel() {
  if (!me?.admin) return locked()
  return (
    '<article><div class="kmhead"><h2>' +
    t('API health dashboard|सेवाओं की स्थिति') +
    '</h2>' +
    btn('Refresh|ताज़ा करें', 'loadAdmin()', 'primary') +
    '</div><div id="admin" aria-live="polite">…</div></article>'
  )
}
const kmTime = (ms) =>
  ms
    ? new Date(ms).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }) + ' IST'
    : '—'
const kmStat = (a, b) =>
  '<section class="kmtile"><span>' +
  esc(a) +
  '</span><strong>' +
  esc(b) +
  '</strong></section>'
const kmStatus = (x) =>
  '<span class="kmchip ' +
  (x === 'ok' ? 'good' : ['waiting', 'off', 'empty'].includes(x) ? '' : 'bad') +
  '">' +
  esc(
    {
      empty: t('Blank image|खाली तस्वीर'),
      waiting: t('No request yet|अभी जाँच नहीं हुई'),
      off: t('Not configured|सेटअप बाकी'),
      ok: t('Success|सफल'),
    }[x] || x,
  ) +
  '</span>'
async function loadAdmin() {
  const el = $('#admin')
  if (!el || !me?.admin) return
  el.textContent = '…'
  try {
    const a = await api('admin')
    if (!el.isConnected || !me?.admin) return
    el.profiles = a.profiles
    const mail = a.health.filter((x) => x.name.startsWith('Mail'))
    const sum = (arr, fn) => arr.reduce((n, x) => n + fn(x), 0)
    const ai = a.health.find((x) => x.name === 'Gemini')
    el.innerHTML =
      '<p>' +
      t(
        'Last observed request per service. Refresh reads the log without making paid test calls. Activity and counters reset at server restart.|हर सेवा का आखिरी अनुरोध। रिफ्रेश पर कोई सशुल्क टेस्ट नहीं चलता। सर्वर रीस्टार्ट पर गिनती रीसेट होती है।',
      ) +
      ' ' +
      kmTime(a.started) +
      '</p>' +
      '<div class="kmstats">' +
      kmStat(t('Saved profiles|सहेजी प्रोफ़ाइल'), a.profiles.length) +
      kmStat(
        t('Farms|खेत'),
        sum(a.profiles, (x) => x.farms),
      ) +
      kmStat(t('Active · last 24 h|सक्रिय · 24 घंटे'), a.active) +
      kmStat('Gemini ' + t('requests|अनुरोध'), ai.calls) +
      kmStat(
        t('Mail accepted|मेल स्वीकार'),
        sum(mail, (x) => x.calls - x.failed),
      ) +
      kmStat(
        t('Mail failed|मेल विफल'),
        sum(mail, (x) => x.failed),
      ) +
      '</div>' +
      '<h3>' +
      t('Connected services|जुड़ी सेवाएँ') +
      '</h3><p>' +
      t('Scheduled checks|स्वचालित जाँच') +
      ' · ' +
      (a.worker ? 'ON' : 'OFF') +
      '</p><div class="kmcards">' +
      a.health
        .map(
          (x) =>
            '<section class="kmcard"><div class="kmhead"><b>' +
            esc(x.name) +
            '</b>' +
            kmStatus(x.status) +
            '</div><p>' +
            kmTime(x.at) +
            ' · ' +
            (x.ms == null ? '—' : x.ms + ' ms') +
            '</p>' +
            t('Requests|अनुरोध') +
            ' ' +
            x.calls +
            ' · ' +
            t('Failed|विफल') +
            ' ' +
            x.failed +
            (x.name === 'NASA'
              ? '<p>HTTP 404 · ' +
                (x.missing || 0) +
                ' · ' +
                t('Blank|खाली') +
                ' ' +
                (x.empty || 0) +
                '</p>'
              : '') +
            '</section>',
        )
        .join('') +
      '</div>' +
      '<details><summary>' +
      t('Errors & email activity|त्रुटियाँ और मेल') +
      ' · ' +
      a.events.length +
      '</summary>' +
      a.events
        .map((x) =>
          line(
            esc(x.name) +
              (x.count ? ' × ' + x.count : '') +
              ' · ' +
              kmTime(x.at),
            kmStatus(x.status),
          ),
        )
        .join('') +
      '</details>' +
      '<details><summary>' +
      t('Manage workspace access|खाते का एक्सेस') +
      '</summary><p>' +
      t(
        'Match the user ID in Account. Pausing blocks app requests and alerts. Saved data stays intact.|खाता पेज की आईडी मिलाएँ। रोकने पर ऐप एक्सेस और अलर्ट रुकेंगे। डेटा सुरक्षित रहेगा।',
      ) +
      '</p><input id="profileSearch" placeholder="User ID" oninput="showProfiles()"><div id="profiles"></div></details>' +
      '<h3>' +
      t('Feedback|सुझाव') +
      '</h3>' +
      a.feedback
        .map((x) =>
          line(
            esc(x.message),
            btn(
              'Resolve & delete|हटाएँ',
              "moderate('" + x.id + "','delete','feedback')",
            ),
          ),
        )
        .join('') +
      goBtn(11)
    showProfiles()
  } catch (e) {
    el.textContent = e.message
  }
}
function showProfiles() {
  const q = $('#profileSearch').value.trim().toLowerCase()
  $('#profiles').innerHTML = $('#admin')
    .profiles.map((x, i) =>
      x.uid.toLowerCase().includes(q)
        ? '<div class="kmcard"><b>' +
          esc(x.uid) +
          '</b><p>' +
          x.farms +
          ' ' +
          t('farms|खेत') +
          ' · ' +
          kmTime(x.seen) +
          '</p>' +
          (x.admin
            ? 'Admin'
            : btn(
                x.paused
                  ? 'Restore access|फिर शुरू करें'
                  : 'Pause access|एक्सेस रोकें',
                'changeAccess(' + i + ')',
              )) +
          '</div>'
        : '',
    )
    .join('')
}
async function changeAccess(i) {
  const x = $('#admin').profiles[i]
  if (!confirm((x.paused ? 'Restore' : 'Pause') + ' access for ' + x.uid + '?'))
    return
  try {
    await api('admin/access', { uid: x.uid, pause: !x.paused })
    await loadAdmin()
  } catch (e) {
    fail(e)
  }
}
function centre() {
  return me
    ? heading(
        'Notifications|सूचनाएँ',
        '<div id="centre" aria-live="polite">…</div>',
      )
    : locked()
}
async function loadCentre(message = '') {
  const el = $('#centre'),
    farm = f
  if (!el || !me) return
  try {
    const a = await api('inbox')
    if (!el.isConnected || farm !== f) return
    const own = a.watches.find((x) => x.farm === f.id)
    el.innerHTML =
      '<div class="kmhead">' +
      btn('Refresh|ताज़ा करें', 'loadCentre()') +
      (a.email
        ? btn('Send test email|टेस्ट ईमेल भेजें', 'testMail(this)', 'primary')
        : '') +
      '</div><p id="kmmsg" role="status">' +
      esc(message) +
      '</p>' +
      (a.email
        ? '<p>' +
          t(
            'Test mail goes only to your verified account. Check Spam too.|टेस्ट मेल आपके सत्यापित खाते में जाएगा। स्पैम भी देखें।',
          ) +
          '</p>'
        : '') +
      '<div class="kmcards">' +
      (a.notes
        .map(
          (x) =>
            '<section class="kmcard ' +
            (x.read ? '' : 'unread') +
            '"><small>' +
            kmTime(x.at) +
            '</small><p>' +
            esc(s.lang === 'hi' ? x.hi : x.en) +
            '</p>' +
            (x.read
              ? ''
              : btn('Mark read|पढ़ लिया', "noteRead('" + x.id + "')")) +
            '</section>',
        )
        .join('') ||
        '<p>' + t('No notifications yet.|अभी कोई सूचना नहीं है।') + '</p>') +
      '</div>' +
      '<h3>' +
      t('Weather alerts|मौसम अलर्ट') +
      ' · ' +
      esc(f.name) +
      '</h3><p>' +
      t(
        'Today’s forecast is checked about every 3 hours while the server runs. Either limit triggers one daily notice per farm. Saving shares the selected coordinates with Open-Meteo. Save again after moving a pin.|सर्वर चालू रहने पर लगभग हर 3 घंटे में आज का पूर्वानुमान जाँचा जाएगा। कोई भी सीमा पूरी होने पर प्रति खेत रोज़ एक सूचना। स्थान Open-Meteo को जाएगा। पिन बदलने पर फिर सहेजें।',
      ) +
      '</p>' +
      (f.coords && f.positionSource
        ? '<form onsubmit="setWeather(event)"><div class="fields">' +
          field(
            'rain',
            'Rain chance (%)|बारिश की संभावना (%)',
            own?.rain ?? 70,
            'number',
            'required min="1" max="100"',
          ) +
          field(
            'wind',
            'Max wind (km/h)|अधिकतम हवा (किमी/घंटा)',
            own?.wind ?? 35,
            'number',
            'required min="1" max="200"',
          ) +
          '</div>' +
          (a.email
            ? '<label><input name="email" type="checkbox" ' +
              (own?.email ? 'checked' : '') +
              '> ' +
              t('Also send email|ईमेल भी भेजें') +
              '</label>'
            : '') +
          '<button class="primary">' +
          t('Save & check|सहेजें और जाँचें') +
          '</button></form>'
        : '<p>' +
          t(
            'Save your field pin in My farms first.|पहले मेरे खेत में पिन सहेजें।',
          ) +
          '</p>' +
          goBtn(1)) +
      a.watches
        .map(
          (x) =>
            '<div class="kmcard"><b>' +
            esc(x.name) +
            '</b> · ' +
            x.rain +
            '% / ' +
            x.wind +
            ' km/h · ' +
            (x.email ? 'Email + ' : '') +
            t('Inbox|सूचनाएँ') +
            '<p>' +
            x.lat +
            ', ' +
            x.lon +
            ' · ' +
            kmTime(x.checked * 1000) +
            '</p><p>' +
            ({
              hit: t('Limit reached|सीमा पूरी हुई'),
              clear: t('Below limits|सीमा से कम'),
              mail_failed: t(
                'Check your notifications. Email failed.|सूचना देखें। ईमेल नहीं गया।',
              ),
            }[x.result] || '') +
            '</p>' +
            btn(
              'Stop weather alerts|मौसम अलर्ट बंद करें',
              "stopWeather('" + x.id + "')",
            ) +
            '</div>',
        )
        .join('') +
      '<h3>' +
      t('Mandi targets|मंडी लक्ष्य') +
      '</h3>' +
      goBtn(5)
  } catch (e) {
    el.textContent = e.message
  }
}
async function testMail(b) {
  const msg = $('#kmmsg')
  b.disabled = true
  msg.textContent = '…'
  try {
    await api('test-email', {})
    if (msg.isConnected)
      await loadCentre(
        t(
          'Accepted for sending. Check inbox and spam for delivery.|भेजने का अनुरोध स्वीकार हुआ। इनबॉक्स और स्पैम देखें।',
        ),
      )
  } catch (e) {
    msg.textContent =
      e.status === 429
        ? t(
            'Please wait before retrying. A daily limit also applies.|थोड़ी देर बाद कोशिश करें। दैनिक सीमा भी है।',
          )
        : t(
            'Email could not be sent. Contact the administrator.|मेल नहीं गया। व्यवस्थापक से संपर्क करें।',
          )
  } finally {
    b.disabled = false
  }
}
async function noteRead(id) {
  try {
    await api('read', { id })
    await loadCentre()
  } catch (e) {
    fail(e)
  }
}
async function stopWeather(remove) {
  try {
    await api('weather-watch', { remove })
    await loadCentre()
  } catch (e) {
    fail(e)
  }
}
async function setWeather(e) {
  e.preventDefault()
  const d = fields(e),
    b = e.target.querySelector('button')
  b.disabled = true
  try {
    const r = await api('weather-watch', {
      farm: f.id,
      name: f.name,
      lat: f.coords.lat,
      lon: f.coords.lon,
      rain: +d.rain,
      wind: +d.wind,
      email: !!d.email,
    })
    if (b.isConnected)
      await loadCentre(
        r.pending
          ? t('Saved. Forecast pending.|सहेजा गया। मौसम की जाँच बाकी है।')
          : t('Weather alert saved.|मौसम अलर्ट सहेजा गया।'),
      )
  } catch (err) {
    fail(err)
  } finally {
    b.disabled = false
  }
}
function nextPrice(data) {
  const a = data.map((x) => Number(x[1]))
  if (a.length < 12)
    return (
      '<p>' +
      t(
        'Trend needs 12 reporting days. Load a longer history.|अनुमान के लिए 12 दिन के भाव चाहिए। 30 दिन के भाव लाएँ।',
      ) +
      '</p>'
    )
  const trend = (v) => {
    const m = (v.length - 1) / 2,
      avg = v.reduce((n, x) => n + x, 0) / v.length
    const slope =
      v.reduce((n, x, i) => n + (i - m) * (x - avg), 0) /
      v.reduce((n, x, i) => n + (i - m) ** 2, 0)
    return Math.max(0, avg + slope * (v.length - m))
  }
  let err = 0,
    base = 0
  for (let i = a.length - 4; i < a.length; i++) {
    err += Math.abs(trend(a.slice(0, i)) - a[i]) / 4
    base += Math.abs(a[i] - a[i - 1]) / 4
  }
  return (
    '<section class="kmcard">' +
    line(
      t('Next report estimate · ₹/q|अगली रिपोर्ट का अनुमान · ₹/क्विंटल'),
      money(err < base ? trend(a) : a.at(-1)),
    ) +
    '<p>' +
    t(
      'Mean absolute error over last 4 checks|पिछली 4 जाँच की औसत निरपेक्ष त्रुटि',
    ) +
    ' · ' +
    money(Math.min(err, base)) +
    '</p>' +
    (err < base
      ? t('Linear trend|रेखीय रुझान')
      : t(
          'Last price used because the trend was no better.|रुझान बेहतर नहीं था इसलिए अंतिम भाव लिया।',
        )) +
    ' · ' +
    t(
      'Experimental, gaps possible. Sale prices may differ.|प्रयोगात्मक अनुमान। कुछ दिन छूट सकते हैं। बिक्री भाव बदल सकता है।',
    ) +
    '</section>'
  )
}
function previewCrop(el) {
  const box = $('#leafPreview')
  box.replaceChildren()
  if (!el.files[0]) return
  const img = new Image()
  img.alt = t('Selected photo|चुनी हुई फोटो')
  img.style = 'max-width:100%;max-height:220px;border-radius:12px'
  img.onload = img.onerror = () => URL.revokeObjectURL(img.src)
  img.src = URL.createObjectURL(el.files[0])
  box.append(img)
}
function reviewCrop() {
  if (!$('#photo').files.length) return $('#photo').click()
  const q = $('[name=q]')
  if (
    q.value &&
    !confirm(t('Replace your draft question?|लिखा हुआ सवाल बदलें?'))
  )
    return
  q.value = t(
    'Describe visible crop symptoms and any uncertainty. What should I show a local expert?|फसल के दिख रहे लक्षण और अनिश्चितता बताएँ। स्थानीय विशेषज्ञ को क्या दिखाऊँ?',
  )
  q.focus()
}
