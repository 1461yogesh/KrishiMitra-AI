const today = (offset = 0) =>
  new Date(Date.now() + offset * 86400000).toLocaleDateString('sv-SE', {
    timeZone: 'Asia/Kolkata',
  })
const locked = () =>
  '<article>' +
  t(
    'Open Local workspace or sign in for this feature.|इस सुविधा के लिए स्थानीय खाता खोलें या लॉग इन करें।',
  ) +
  '</article>'
const heading = (title, body) =>
  '<article><h2>' + t(title) + '</h2>' + body + '</article>'
const field = (k, l, v = '', type = 'text', extra = '') =>
  `<label>${t(l)}<input name="${k}" type="${type}" value="${esc(v)}" ${extra}></label>`
const fields = (e) => Object.fromEntries(new FormData(e.target))
const dateText = (n) =>
  new Date(n).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
function quickLinks() {
  return heading(
    'Explore your farm|अन्य सुविधाएं',
    '<div class="row">' + [7, 8, 9, 10, 11].map(goBtn).join('') + '</div>',
  )
}
function account() {
  return heading(
    'Farmer profile|किसान प्रोफाइल',
    `<p>${me ? (cfg.demo ? 'Single-user local SQLite' : esc(session?.user.email)) : 'Browser guest'} · ${me?.expert ? 'Verified expert' : ''}</p>
 ${me && !cfg.demo ? line(t('User ID|यूज़र आईडी'), esc(me.uid)) : ''}
 <form onsubmit="event.preventDefault();s.alias=this.alias.value;save();notice('Profile saved')">${field('alias', 'Public display name|सार्वजनिक नाम', s.alias || 'Farmer', 'text', 'required maxlength="40"')}<button>Save profile</button></form>
 <p>${t('Export includes private farm notes and chats. Keep the file safe.|डाउनलोड में निजी जानकारी और चैट भी है। इसे सुरक्षित रखें।')}</p>
 ${btn('Export JSON|डाउनलोड', 'download("krishi-backup.json",JSON.stringify(s,null,2))')} ${btn('Retry save|फिर सहेजें', 'sync()')} ${btn('Sign out / exit|बाहर जाएं', 'logout()')}
 <p>${me ? 'Cloud and local server workspaces need a connection to save. Offline browser demo uses separate device storage.' : 'Browser data stays on this device until cleared.'}</p>`,
  )
}
function download(name, data) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: 'text/plain' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
function reminders() {
  const due = f.entries.filter((e) => !e.done && e.date <= today(7))
  return (
    heading(
      'Due or coming up in 7 days|अगले 7 दिन और बाकी काम',
      due.map((e) => line(esc(taskTitle(e)), esc(e.date))).join('') ||
        t('No pending tasks.|कोई काम बाकी नहीं।'),
    ) +
    heading(
      'Reminders|याद दिलाएं',
      btn('Enable while open|ऐप खुले रहने पर सूचना', 'notifyTasks(true)') +
        ' ' +
        btn('Calendar file (.ics)|कैलेंडर डाउनलोड', 'calendar()') +
        ' ' +
        goBtn(6),
    )
  )
}
async function notifyTasks(enable = false) {
  if (!('Notification' in window)) {
    if (enable) alert('Use calendar export on this device')
    return
  }
  if (enable) {
    s.notify = (await Notification.requestPermission()) === 'granted'
    save()
  }
  if (!s.notify || Notification.permission !== 'granted') return
  for (const farm of s.farms) {
    const count = farm.entries.filter(
        (e) => !e.done && e.date <= today(),
      ).length,
      key = 'reminder-' + farm.id
    if (count && (enable || sessionStorage[key] !== today())) {
      const options = { body: farm.name + ' · ' + count + ' tasks due' }
      if (navigator.serviceWorker?.controller)
        (await navigator.serviceWorker.ready).showNotification(
          'KrishiMitra',
          options,
        )
      else new Notification('KrishiMitra', options)
      sessionStorage[key] = today()
    }
  }
}
setInterval(() => {
  if (mode === 'app') notifyTasks().catch(() => {})
}, 60000)
function calendar() {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KrishiMitra//Farm//EN',
  ]
  for (const [i, e] of f.entries.entries())
    if (!e.done)
      lines.push(
        'BEGIN:VEVENT',
        'UID:' +
          String(f.id + '-' + (e.id || i + '-' + e.date)).replace(
            /[^a-zA-Z0-9-]/g,
            '',
          ) +
          '@krishimitra',
        'DTSTAMP:' +
          new Date()
            .toISOString()
            .replace(/[-:]/g, '')
            .replace(/\.\d+Z/, 'Z'),
        'DTSTART;VALUE=DATE:' + e.date.replaceAll('-', ''),
        'SUMMARY:' + taskTitle(e).replace(/[\r\n,;\\]/g, ' '),
        'BEGIN:VALARM',
        'TRIGGER:-PT12H',
        'ACTION:DISPLAY',
        'DESCRIPTION:Farm task',
        'END:VALARM',
        'END:VEVENT',
      )
  download('farm.ics', [...lines, 'END:VCALENDAR', ''].join('\r\n'))
}
function rotation() {
  return heading(
    'Rotation check|फसल चक्र',
    line(t('Previous crop|पिछली फसल'), esc(f.previous || '—')) +
      line(t('Selected crop|चुनी फसल'), t(crops[f.crop][0])) +
      (crops[f.crop][0]
        .toLowerCase()
        .split('|')
        .includes((f.previous || '').toLowerCase())
        ? t(
            'Same crop again. Review rotation with your local adviser.|फसल दोहरा रहे हैं। स्थानीय सलाहकार से चक्र की समीक्षा करें।',
          )
        : t(
            'Compare the previous harvest date, soil report and irrigation before changing crops.|फसल बदलने से पहले कटाई की तारीख, मिट्टी और पानी जांचें।',
          )) +
      ' ' +
      goBtn(7),
  )
}
function mix() {
  const items = crops.map((c, i) => [i, c[0]])
  return heading(
    'Divide the field|खेत का बंटवारा',
    `<p>${farmLabel()} · ${rs(f.budget)}</p><form id="mix" oninput="mixResult()"><div class="fields">${select('a', 'Crop A|फसल A', items, f.crop)}${select('b', 'Crop B|फसल B', items, f.crop === 1 ? 0 : 1)}</div>${field('share', 'Crop A share (%)|फसल A का हिस्सा (%)', 50, 'range', 'min="0" max="100"')}</form><div id="mixResult"></div><p>${t(warning)} ${t('Costs scale with acreage. Search tests 5% steps across example month and water matches. Fixed overheads and risk correlations are excluded.|लागत क्षेत्रफल के अनुपात में है। खोज 5% हिस्सों पर महीने, पानी और बजट जांचती है।')}</p>${btn('Find highest base net within budget|बजट में अधिकतम उदाहरण आय', 'bestMix()', 'primary')} ${goBtn(3)}`,
  )
}
function blended(a, b, x) {
  const sum = (k, d = 0) => calc(a, d, d)[k] * x + calc(b, d, d)[k] * (1 - x)
  return { cost: sum('cost'), net: sum('net'), down: sum('net', -25) }
}
function mixResult() {
  const { a, b, share } = Object.fromEntries(new FormData($('#mix'))),
    x = share / 100,
    v = blended(+a, +b, x)
  $('#mixResult').innerHTML =
    line('A / B', share + '% / ' + (100 - share) + '%') +
    line(
      t('Acres|एकड़'),
      (x * f.area).toFixed(2) + ' / ' + ((1 - x) * f.area).toFixed(2),
    ) +
    line(t('Investment|लागत'), rs(v.cost)) +
    line(t('Budget left|शेष बजट'), rs(f.budget - v.cost)) +
    line(t('Base net|शुद्ध आय'), rs(v.net)) +
    line(
      t('Net if price and yield fall 25%|भाव और उपज 25% कम होने पर'),
      rs(v.down),
    ) +
    ((x && !eligible().includes(+a)) || (x < 1 && !eligible().includes(+b))
      ? '<p>Outside example month or water limits.</p>'
      : '')
}
function bestMix() {
  let best
  for (const a of eligible())
    for (const b of eligible())
      for (let share = 0; share <= 100; share += 5) {
        const v = blended(a, b, share / 100)
        if (v.cost <= f.budget && (!best || v.net > best.net))
          best = { a, b, share, ...v }
      }
  if (!best) return alert('No full-field allocation fits the saved limits.')
  for (const k of ['a', 'b', 'share']) $('#mix').elements[k].value = best[k]
  mixResult()
}
const languages = {
  '': 'Auto',
  Hindi: 'hi-IN',
  English: 'en-IN',
  Hinglish: 'hi-IN',
  Marathi: 'mr-IN',
  Bengali: 'bn-IN',
  Tamil: 'ta-IN',
  Telugu: 'te-IN',
  Gujarati: 'gu-IN',
  Punjabi: 'pa-IN',
  Kannada: 'kn-IN',
}
function voiceCode() {
  return (
    (s.voice === 'Hinglish' ? 'hi-IN' : languages[s.voice]) ||
    (s.lang === 'hi' ? 'hi-IN' : 'en-IN')
  )
}
function voiceSettings() {
  return heading(
    'Chat preferences|चैट विकल्प',
    select(
      'voice',
      'Gemini reply and speech language|उत्तर और आवाज की भाषा',
      Object.keys(languages).map((k) => [k, k || 'Auto']),
      s.voice || '',
      's.voice=this.value;save()',
    ) +
      (online
        ? field(
            'photo',
            'Optional crop or soil report image|वैकल्पिक फोटो',
            '',
            'file',
            'id="photo" onchange="previewCrop(this)" accept="image/png,image/jpeg,image/webp"',
          ) +
          '<div id="leafPreview"></div>' +
          btn('Review crop symptoms|फसल के लक्षण देखें', 'reviewCrop()') +
          '<p>Only attach a redacted image. With Gemini selected, Google receives the image, soil notes, question, recent chat and field plan. Photos are resized and excluded from chat storage. Verify readings with an expert.</p>'
        : ''),
  )
}
async function resizePhoto(file) {
  if (file.size > 12000000) throw Error('Choose an image below 12 MB')
  const im = await createImageBitmap(file),
    k = Math.min(1, 1440 / Math.max(im.width, im.height)),
    c = document.createElement('canvas')
  c.width = im.width * k
  c.height = im.height * k
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height)
  im.close()
  return c.toDataURL('image/jpeg', 0.8).split(',')[1]
}
function soil() {
  const v = f.soil || {}
  return heading(
    'Soil test record|मिट्टी परीक्षण',
    `<form onsubmit="event.preventDefault();f.soil=fields(event);render()"><div class="fields">${field('date', 'Sample date|तारीख', v.date, 'date')}${field('type', 'Soil type|मिट्टी का प्रकार', v.type)}${field('ph', 'pH', v.ph, 'number', 'min="0" max="14" step="0.01"')}${['N', 'P', 'K'].map((k) => field(k, k + ' (include unit)', v[k])).join('')}</div><button class="primary">Save</button></form>${v.ph ? line('pH', Number(v.ph) < 7 ? 'Acidic' : Number(v.ph) > 7 ? 'Alkaline' : 'Neutral') : ''}<p>${t('To read a report photo, attach it in Assistant and ask Gemini to transcribe values. Verify units before saving. Crop photos support visual notes and referral only.|रिपोर्ट की फोटो सहायक में जोड़ें। Gemini से आंकड़े पढ़वाएं और इकाइयां जांचकर सहेजें। फोटो से पक्का निदान नहीं होता।')}</p>${goBtn(4)} ${goBtn(11)}`,
  )
}
function bars(items) {
  const max = Math.max(1, ...items.map((x) => Math.abs(x[1])))
  return items
    .map(
      ([label, n]) =>
        `<div class="plot"><span>${esc(label)}</span><meter min="0" max="${max}" value="${Math.abs(n)}"></meter><b>${esc(n)}</b></div>`,
    )
    .join('')
}
async function weather(direct = false) {
  const el = $('#forecast'), farm = f, owner = me?.uid
  if (!el || el.dataset.loading) return
  const current = () => el.isConnected && farm === f && owner === me?.uid
  el.dataset.loading = '1'
  el.textContent = '…'
  let loc, stage = 'place'
  try {
    loc = await fieldPoint(farm)
    if (!current()) return
    const lat = Number(loc.latitude), lon = Number(loc.longitude)
    if (!(lat >= 6 && lat <= 38 && lon >= 67 && lon <= 98))
      throw Error('Invalid point')
    const names = ['temperature_2m_max','temperature_2m_min','precipitation_sum','precipitation_probability_max']
    let d
    if (me && direct !== true) {
      stage = 'server'
      d = (await api('weather', {lat,lon})).daily
    } else {
      stage = 'device'
      const params = new URLSearchParams({
        latitude: lat, longitude: lon, timezone: 'Asia/Kolkata',
        forecast_days: 7, daily: names.join(',')
      })
      const res = await fetch('https://api.open-meteo.com/v1/forecast?' + params, {
        credentials: 'omit', referrerPolicy: 'no-referrer',
        signal: window.AbortSignal?.timeout?.(15000)
      })
      if (!res.ok) throw Object.assign(Error('Weather unavailable'), {status: res.status})
      d = (await res.json()).daily
    }
    if (!current()) return
    if (!Array.isArray(d?.time) || d.time.length !== 7 ||
        !d.time.every((day,i) => day === today(i)) ||
        !names.every(k => Array.isArray(d[k]) && d[k].length === 7 && d[k].every(Number.isFinite)))
      throw Error('Incomplete forecast')
    stage = 'save'
    farm.weather = { at: Date.now(), place: loc.name, lat, lon, d }
    save()
    el.innerHTML = weatherView(farm.weather)
  } catch (err) {
    if (!current()) return
    const auth = [401,403].includes(err.status) || err.message === 'Sign in again'
    const message = stage === 'place'
      ? t('Could not locate the field. Check the district or save a pin in My farms.|खेत नहीं मिला। जिला जाँचें या मेरे खेत में पिन लगाएँ।')
      : stage === 'save' ? t('Could not save this forecast.|मौसम सहेजा नहीं जा सका।')
      : auth ? t('Sign in again to load weather.|मौसम के लिए फिर लॉग इन करें।')
      : err.status === 429 ? t('Request limit reached. Try later.|अनुरोध सीमा पूरी हुई। बाद में कोशिश करें।')
      : t('Forecast service unavailable. Try later.|मौसम सेवा उपलब्ध नहीं है। बाद में कोशिश करें।')
    el.textContent = message
    if (stage === 'server' && !auth && (!err.status || err.status >= 500)) {
      const note = document.createElement('p'), button = document.createElement('button')
      note.textContent = t('Optional device forecast shares field coordinates and your IP directly with Open-Meteo. Scheduled alerts still use the server.|वैकल्पिक जाँच में खेत के निर्देशांक और आपका IP सीधे Open-Meteo को भेजे जाएँगे। अलर्ट सर्वर से ही चलेंगे।')
      button.type = 'button'
      button.textContent = t('Load from this device|इस डिवाइस से मौसम देखें')
      button.onclick = () => weather(true)
      el.append(note, button)
    }
    if (farm.weather && stage !== 'save') {
      const last = document.createElement('section')
      last.innerHTML = '<p>' + t('Last saved forecast|पिछला सहेजा गया मौसम') + '</p>' + weatherView(farm.weather)
      el.append(last)
    }
  } finally {
    delete el.dataset.loading
  }
}
function weatherView(w) {
  const d = w.d
  return (
    esc(w.place + ' · ' + w.lat + ', ' + w.lon + ' · ' + dateText(w.at)) +
    d.time
      .map((day, i) =>
        line(
          esc(day) +
            (d.precipitation_probability_max[i] >= 70 ? ' ☂' : '') +
            (d.temperature_2m_max[i] >= 40 ? ' ☀' : ''),
          esc(
            d.temperature_2m_min[i] +
              '–' +
              d.temperature_2m_max[i] +
              ' °C · ' +
              d.precipitation_sum[i] +
              ' mm · ' +
              d.precipitation_probability_max[i] +
              '%',
          ),
        ),
      )
      .join('') +
    '<p>☂ ≥70% precipitation chance · ☀ ≥40°C. App flags only. Check official alerts at <a href="https://mausam.imd.gov.in/">IMD</a>. Forecast and geocoding via <a href="https://open-meteo.com/">Open-Meteo</a>.</p>'
  )
}
let priceGroups = []
function historyPanel() {
  const groups = new Map()
  for (const r of f.history || []) {
    const k = [r.commodity, r.market, r.variety].join(' · ')
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push([r.arrival_date, +r.modal_price])
  }
  const key = (d) => (d.includes('/') ? d.split('/').reverse().join('-') : d)
  priceGroups = [...groups].map(([k, v]) =>
    v.sort((a, b) => key(a[0]).localeCompare(key(b[0]))).map((row) => row[1]),
  )
  return heading(
    'Earlier saved reports|पहले सहेजे गए भाव',
    '<p>Reported min / modal / max in ₹ per quintal. Compare dates and grades. New reports appear in the market panel above.</p>' +
      [...groups]
        .map(
          ([k, v], i) =>
            '<details><summary>' +
            esc(k) +
            '</summary>' +
            bars(
              v.sort((a, b) => key(a[0]).localeCompare(key(b[0]))).slice(-30),
            ) +
            btn('Test trend in Research', 'useSeries(' + i + ')') +
            '</details>',
        )
        .join(''),
  )
}
function research() {
  return (
    heading(
      'District yield experiments|जिला उपज अध्ययन',
      `<p>${farmLabel()}</p><p>${t('Historical data only. Each estimate is for its printed year. Error is the average absolute miss across three held-out years in quintals per acre. Lower is better. Baseline repeats the previous yield. These results never change your budget automatically.|ये पुराने आंकड़े हैं। अनुमान केवल दिखाए साल के लिए है। त्रुटि तीन वर्षों की औसत निरपेक्ष गलती है, क्विंटल प्रति एकड़ में। कम बेहतर है। बजट अपने आप नहीं बदलता।')}</p><div id="research">${me ? '…' : locked()}</div>`,
    ) +
    heading(
      'Next market observation|अगला मंडी भाव',
      '<p>Enter at least 12 consecutive reported modal prices for the same market, variety and unit, oldest first. This experimental linear trend projects one observation ahead. Irregular dates and seasonal shifts can make it unreliable.</p><textarea id="series" aria-label="Price series" placeholder="₹/quintal, comma separated"></textarea>' +
        btn('Evaluate trend|रुझान देखें', 'priceFit()') +
        '<div id="fit"></div>',
    )
  )
}
async function loadResearch() {
  const el = $('#research')
  try {
    const rows =
      f.state && f.district
        ? await api('forecast', { state: f.state, district: f.district })
        : []
    const matches = rows.filter((r) =>
      eligible().some(
        (i) => crops[i][0].split('|')[0] === r.crop && calc(i).cost <= f.budget,
      ),
    )
    el.innerHTML =
      (matches.length
        ? '<h3>Historical comparison for planner matches</h3>' +
          matches
            .map((r) =>
              line(
                esc(r.crop + ' · ' + r.season + ' · ' + r.year),
                esc(r.estimate + ' q/acre'),
              ),
            )
            .join('')
        : '') +
      (rows
        .map((r) =>
          line(
            esc(
              r.crop +
                ' · ' +
                r.season +
                ' · ' +
                r.year +
                ' · ' +
                r.n +
                ' observations',
            ),
            esc(
              r.estimate +
                ' q/acre · MAE ' +
                r.mae +
                ' · baseline ' +
                r.baseline,
            ),
          ),
        )
        .join('') ||
        'No matching historical series. Check spelling and coverage.')
  } catch (e) {
    el.textContent = e.message
  }
}
function priceFit() {
  const v = $('#series')
    .value.trim()
    .split(/[\s,]+/)
    .map(Number)
  if (
    v.length < 12 ||
    v.length > 1000 ||
    v.some((x) => !Number.isFinite(x) || x <= 0)
  )
    return alert('Enter 12–1000 positive prices.')
  const next = (a) => {
    const n = a.length,
      m = (n - 1) / 2,
      avg = a.reduce((x, y) => x + y) / n
    const slope =
      a.reduce((x, y, i) => x + (i - m) * (y - avg), 0) /
      a.reduce((x, y, i) => x + (i - m) ** 2, 0)
    return Math.max(0, avg + slope * (n - m))
  }
  let err = 0,
    base = 0
  for (let i = v.length - 4; i < v.length; i++) {
    err += Math.abs(next(v.slice(0, i)) - v[i]) / 4
    base += Math.abs(v[i - 1] - v[i]) / 4
  }
  $('#fit').innerHTML =
    line('Next observation (experimental)', rs(next(v))) +
    line('Last four rolling errors · mean absolute', rs(err)) +
    line('Repeat-last baseline error', rs(base)) +
    (err >= base ? '<p>The trend did not beat the simple baseline.</p>' : '') +
    bars(v.slice(-12).map((x, i) => [i + 1, x]))
}
function satellite() {
  return heading(
    'Regional satellite comparison|क्षेत्रीय उपग्रह तुलना',
    `<p>NASA GIBS · NOAA-20 VIIRS / Aqua MODIS / Terra MODIS / Suomi NPP VIIRS true colour. Enter coordinates to compare two dates around the field. Coarse regional images can be cloudy or missing. They cannot resolve individual crop health. Loading sends regional tile locations to NASA. If both images are missing for a date, you can search the previous seven days. District coordinates are approximate.</p>
 <button onclick="fillSatellite(this)">${t('Fill from selected field|खेत से स्थान भरें')}</button>
 <form onsubmit="tiles(event)"><div class="fields">${field('lat', 'Latitude|अक्षांश', f.mapPoint?.lat ?? f.coords?.lat ?? f.weather?.lat, 'number', 'required min="6" max="38" step="any"')}${field('lon', 'Longitude|देशांतर', f.mapPoint?.lon ?? f.coords?.lon ?? f.weather?.lon, 'number', 'required min="67" max="98" step="any"')}${field('a', 'Earlier date|पहली तारीख', today(-15), 'date', 'required max="' + today() + '"')}${field('b', 'Later date|दूसरी तारीख', today(-2), 'date', 'required max="' + today() + '"')}</div><button class="primary">Compare imagery</button></form><div id="tiles" class="fields"></div>`,
  )
}
function community() {
  if (!me) return locked()
  return heading(
    'Farmer community|किसान समुदाय',
    `<p>Posts and replies are shared with signed-in members after moderation. Avoid contact details. Expert badges are assigned by the operator. Replies are not guaranteed.</p><form onsubmit="publish(event)">${field('alias', 'Public name|नाम', s.alias || 'Farmer', 'text', 'required maxlength="40"')}${select(
      'topic',
      'Topic|विषय',
      [
        ['Question', 'Question|सवाल'],
        ['Expert request', 'Expert request|विशेषज्ञ से सवाल'],
        ['Experience', 'Experience|अनुभव'],
      ],
      'Question',
    )}<textarea name="message" required maxlength="1200" aria-label="Question"></textarea><button>Submit</button></form><div id="board"></div>`,
  )
}
async function publish(e) {
  e.preventDefault()
  try {
    await api('post', fields(e))
    e.target.reset()
    loadBoard()
  } catch (e) {
    fail(e)
  }
}
async function loadBoard() {
  const el = $('#board')
  try {
    const posts = await api('board')
    const item = (p) =>
      `<div class="bubble"><b>${esc(p.body.alias)} ${p.body.expert ? '· Verified expert' : ''}</b> · ${esc(p.body.topic)} · ${dateText(p.created)} ${p.body.approved ? '' : '· Pending'}<p>${esc(p.body.message)}</p>${me.admin && !p.body.approved ? btn('Approve', "moderate('" + p.id + "','approve')") : ''} ${me.admin || p.mine ? btn('Delete', "moderate('" + p.id + "','delete')") : ''}</div>`
    el.innerHTML =
      posts
        .filter((p) => !p.body.parent)
        .map(
          (p) =>
            item(p) +
            posts
              .filter((r) => r.body.parent === p.id)
              .map(item)
              .join('') +
            (p.body.approved
              ? `<form onsubmit="publish(event)"><input type="hidden" name="parent" value="${p.id}"><input type="hidden" name="alias" value="${esc(s.alias || 'Farmer')}"><input required maxlength="1200" name="message" aria-label="Reply"><button>Reply</button></form>`
              : ''),
        )
        .join('') || 'No posts yet.'
  } catch (e) {
    el.textContent = e.message
  }
}
async function moderate(id, action, kind = 'post') {
  if (action === 'delete' && !confirm('Delete this item?')) return
  try {
    await api('moderate', { id, action, kind })
    render()
  } catch (e) {
    fail(e)
  }
}
function services() {
  return (
    heading(
      'Official services|सरकारी सेवाएं',
      [
        ['Income support · PM-KISAN', 'https://pmkisan.gov.in/'],
        ['Crop insurance · PMFBY', 'https://pmfby.gov.in/'],
        ['Find schemes · myScheme', 'https://www.myscheme.gov.in/'],
        ['Soil Health Card', 'https://soilhealth.dac.gov.in/'],
        ['Agricultural extension · ICAR', 'https://icar.gov.in/'],
        ['UP agriculture', 'https://upagriculture.com/'],
        [
          'District crop statistics',
          'https://data.desagri.gov.in/website/apy-query-report-web',
        ],
      ]
        .map(([n, url]) =>
          line(
            esc(n),
            '<a href="' + url + '" target="_blank" rel="noopener">Open ↗</a>',
          ),
        )
        .join('') +
        '<p>Check current eligibility and deadlines on the official portal.</p>',
    ) +
    heading(
      'Feedback|सुझाव',
      me
        ? '<form onsubmit="feedback(event)"><textarea aria-label="Feedback" name="message" required maxlength="1000"></textarea><button>Send to administrator</button></form>'
        : locked(),
    )
  )
}
async function feedback(e) {
  e.preventDefault()
  try {
    await api('feedback', fields(e))
    e.target.reset()
    alert('Saved')
  } catch (e) {
    fail(e)
  }
}
function schedule() {
  return heading(
    'Add a crop cycle|फसल का समय जोड़ें',
    `<p>${t('Choose your dates. Intermediate review dates are suggestions. Edit each task to suit your field.|अपनी तारीखें चुनें। बीच के काम योजना के लिए हैं। तारीखें बदल सकते हैं।')}</p><form onsubmit="addCycle(event)" oninput="previewCycle(this)"><div class="fields">${field('start', 'Sowing date|बुवाई', today(), 'date', 'required')}${field('end', 'Expected harvest|कटाई', '', 'date', 'required')}</div><div id="cyclePreview"></div><button>${t('Add cycle|चक्र जोड़ें')} · ${t(crops[f.crop][0])}</button></form>`,
  )
}
function ruleEditor() {
  const r = rule(f.crop)
  return heading(
    'Local crop calendar|स्थानीय फसल समय',
    `<p>${t(crops[f.crop][0])} · Replace the example months and water band with locally confirmed values. Select another crop in Profit & loss to edit its rules.</p><form onsubmit="saveRule(event)">${field('months', 'Sowing months (1–12, comma separated)|बुवाई के महीने', r.months.join(','), 'text', 'required')}${select(
      'water',
      'Water needed|पानी',
      water.slice(1).map((v, i) => [i + 1, v]),
      r.water,
    )}<button>Save local rule</button></form>`,
  )
}
function saveRule(e) {
  e.preventDefault()
  const d = fields(e),
    months = [...new Set(d.months.split(',').map(Number))]
  if (months.some((v) => !Number.isInteger(v) || v < 1 || v > 12))
    return alert('Use month numbers 1–12')
  if (!f.rules) f.rules = {}
  f.rules[f.crop] = { months, water: +d.water }
  render()
}
let modelRows = []
async function loadRanking() {
  main.insertAdjacentHTML(
    'beforeend',
    heading(
      'Model comparison|मॉडल तुलना',
      field(
        'year',
        'Target crop year|फसल वर्ष',
        new Date().getFullYear(),
        'number',
        'id="targetYear" oninput="rankYear()"',
      ) + '<div id="ranking"></div>',
    ),
  )
  const el = $('#ranking')
  try {
    const rows =
      f.state && f.district
        ? await api('forecast', { state: f.state, district: f.district })
        : []
    if (el.isConnected) {
      modelRows = rows
      rankYear()
    }
  } catch (e) {
    el.textContent = e.message
  }
}
function rankYear() {
  const year = Number($('#targetYear').value)
  const rows = modelRows
    .filter((r) => r.year === year)
    .map((r) => ({
      ...r,
      i: crops.findIndex((c) => c[0].split('|')[0] === r.crop),
    }))
    .filter((r) => eligible().includes(r.i) && calc(r.i).cost <= f.budget)
  for (const r of rows)
    r.net = r.estimate * f.area * plan(r.i).p - calc(r.i).cost
  rows.sort((a, b) => b.net - a.net)
  $('#ranking').innerHTML =
    '<p>District yield × saved price minus saved costs. Match season manually. Historical years are demonstrations only. Verify local inputs and compare model error before using any result.</p>' +
    (rows
      .map((r) =>
        line(
          esc(
            r.crop +
              ' · ' +
              r.season +
              ' · ' +
              r.year +
              ' · ' +
              r.estimate +
              ' q/acre · ' +
              (r.mae >= r.baseline
                ? 'baseline as good or better'
                : 'lower historical model error'),
          ),
          rs(r.net),
        ),
      )
      .join('') ||
      'No matching model for this year, district, water, month and budget. No substitute estimate was used.') +
    ' ' +
    goBtn(8)
}

function useSeries(i) {
  go(8)
  $('#series').value = priceGroups[i].join(', ')
  if (priceGroups[i].length >= 12) priceFit()
  $('#series').scrollIntoView()
}
