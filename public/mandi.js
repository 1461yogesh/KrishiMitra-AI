// Keep market views isolated by farm and ignore late replies from older searches.
const marketViews = new WeakMap()
const money = (x) =>
  x == null
    ? '—'
    : '₹' + Number(x).toLocaleString('en-IN', { maximumFractionDigits: 2 })
const region = () => JSON.stringify([f.state, f.district])
const seriesKey = (r) =>
  JSON.stringify([r.market, r.commodity, r.variety, r.grade])
const placeKey = (r) =>
  JSON.stringify([r.state || f.state, r.district || f.district, r.market])
function viewPrices() {
  const v = marketViews.get(f)
  return v?.region === region() ? v : null
}
function marketPanel() {
  return (
    '<article class="market"><h2>' +
    t('Reported mandi prices|दर्ज मंडी भाव') +
    '</h2><p>' +
    esc([f.district, f.state].filter(Boolean).join(', ')) +
    ' · ₹/' +
    t('quintal|क्विंटल') +
    '</p>' +
    '<form onsubmit="event.preventDefault();mandi()">' +
    input(
      'commodity',
      'Crop in Hindi or English|फसल हिंदी या अंग्रेजी में',
      f.lastCrop || 'Wheat',
      'text',
      'maxlength="80" placeholder="गेहूँ, Wheat, धान"',
    ) +
    '<button class="primary">' +
    t('Check market|भाव देखें') +
    '</button></form>' +
    '<small>' +
    t(
      'Search checks public reports and enables three-hour refresh while your server runs. Manage below.|खोज के बाद सर्वर चालू रहने पर हर तीन घंटे में भाव जाँचे जाएंगे। इसे नीचे बंद कर सकते हैं।',
    ) +
    '</small>' +
    '<p id="marketNotice" role="status"></p><div id="rates"></div><details><summary>' +
    t(
      'Manage automatic checks and email alerts|ऑटो अपडेट और ईमेल अलर्ट संभालें',
    ) +
    '</summary><div id="watches"></div></details></article>'
  )
}
async function listWatches() {
  const box = $('#watches')
  if (!box || !me) return
  try {
    const rows = await api('watches')
    box.textContent = rows.length
      ? ''
      : t('No active checks|कोई सक्रिय जाँच नहीं')
    for (const q of rows) {
      const p = document.createElement('p')
      p.textContent = [
        q.state,
        q.district,
        q.commodity,
        q.target ? money(q.target) : '',
      ].join(' · ')
      const stop = document.createElement('button')
      stop.textContent = t('Stop updates and alert|अपडेट और अलर्ट बंद करें')
      stop.onclick = async () => {
        try {
          await api('mandi', { ...q, action: 'stop' })
          listWatches()
          if (page === 5) mandi('read')
        } catch (e) {
          fail(e)
        }
      }
      p.append(stop)
      box.append(p)
    }
  } catch (e) {
    box.textContent = e.message
  }
}
async function mandi(action = 'lookup', clear = false) {
  const farm = f,
    box = $('#rates'),
    msg = $('#marketNotice')
  if (!box) return
  if (!me) {
    msg.textContent = t(
      'Sign in or open Local workspace.|लॉग इन करें या लोकल वर्कस्पेस खोलें।',
    )
    return
  }
  const old = viewPrices()
  const crop =
    action === 'lookup'
      ? $('[name=commodity]').value.trim()
      : old?.query.commodity || f.lastCrop
  if (!crop || !f.state || !f.district) {
    if (action !== 'read')
      msg.textContent = t(
        'Choose a state, district and crop first.|पहले राज्य, जिला और फसल चुनें।',
      )
    return
  }
  const request = Symbol(),
    where = region()
  box.request = request
  msg.textContent =
    action === 'history'
      ? t(
          'Loading up to 30 days. Keep this tab open…|30 दिनों तक के भाव आ रहे हैं। टैब खुला रखें…',
        )
      : t('Checking reports…|भाव देख रहे हैं…')
  const target = action === 'alert' && !clear ? $('#target').value : null
  try {
    let result
    for (
      let offset = 0;
      offset < (action === 'history' ? 30 : 1);
      offset += 5
    ) {
      if (
        f !== farm ||
        region() !== where ||
        !box.isConnected ||
        box.request !== request
      )
        return
      if (action === 'history')
        msg.textContent =
          t('Loading history|पुराने भाव आ रहे हैं') + ' · ' + offset + '/30'
      result = await api('mandi', {
        state: f.state,
        district: f.district,
        commodity: crop,
        action,
        target,
        offset,
      })
      if (action === 'history' && result.stopHistory) break
    }
    if (
      f !== farm ||
      region() !== where ||
      !box.isConnected ||
      box.request !== request
    )
      return
    if (
      old?.extra?.length &&
      action !== 'lookup' &&
      old.query.commodity === result.query.commodity
    ) {
      result.primary = result.records.slice()
      result.extra = old.extra
      result.records.push(...old.extra.flatMap((x) => x.records))
    }
    result.region = where
    result.days = action === 'history' ? 30 : old?.days
    result.sort = old?.sort
    if (action !== 'lookup') result.grade = old?.grade
    marketViews.set(f, result)
    if (action === 'lookup') f.lastCrop = crop
    msg.textContent = ''
    drawMarket()
    save()
    listWatches()
  } catch (e) {
    if (box.request === request)
      msg.textContent =
        e.message +
        ' ' +
        t(
          'Any visible reports are from the previous check.|दिख रहे भाव पिछली जाँच के हैं।',
        )
  }
}
function prefs(r) {
  f.marketPrefs ??= {}
  return (f.marketPrefs[placeKey(r)] ??= {})
}
function distance(r) {
  const p = f.coords,
    m = prefs(r)
  const point = m.lat && m.lon ? m : m.town
  if (!f.positionSource || !p || !point) return Infinity
  const rad = Math.PI / 180
  const h =
    Math.sin(((point.lat - p.lat) * rad) / 2) ** 2 +
    Math.cos(p.lat * rad) *
      Math.cos(point.lat * rad) *
      Math.sin(((point.lon - p.lon) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)))
}
function marketEdit(i, k, value) {
  const r = viewPrices().records[i]
  const m = prefs(r)
  if (k === 'freight') k = freightKey(r)
  if (k === 'star') m.star = !m.star
  else if (value === '') delete m[k]
  else if (
    Number.isFinite(+value) &&
    +value >= 0 &&
    +value < 1e8 &&
    (k !== 'lat' || (+value >= 6 && +value <= 38)) &&
    (k !== 'lon' || (+value >= 67 && +value <= 98))
  )
    m[k] = +value
  else return alert(t('Check the value|मान जाँचें'))
  save()
  drawMarket()
}
function priceInput(label, value, action) {
  return (
    '<label>' +
    t(label) +
    '<input aria-label="' +
    esc(t(label)) +
    '" data-field="' +
    esc(action) +
    '" type="number" min="0" step="any" value="' +
    esc(value ?? '') +
    '" onchange="' +
    action +
    '"></label>'
  )
}
function sale() {
  const v = viewPrices()
  if (!v) return {}
  f.sales ??= {}
  const k = JSON.stringify([
    f.state,
    f.district,
    v.query.commodity.toLowerCase(),
  ])
  return (f.sales[k] ??= {})
}
function freightKey(r) {
  return 'freight:' + r.commodity.toLowerCase()
}
function pinMarket(i) {
  const r = viewPrices().records[i],
    m = prefs(r)
  openPicker({
    name: r.market,
    prior: m.lat && m.lon ? { lat: m.lat, lon: m.lon } : m.town || null,
    commit: (coords) => {
      Object.assign(m, coords)
      save()
      drawMarket()
    },
  })
}
function importPlan() {
  const i = [
    'Wheat',
    'Mustard',
    'Gram',
    'Potato',
    'Paddy',
    'Bajra',
    'Maize',
    'Moong',
  ].findIndex(
    (x) => x.toLowerCase() === viewPrices().query.commodity.toLowerCase(),
  )
  if (i < 0 || !f.plans[i])
    return alert(
      t(
        'Save matching inputs in Profit & loss first.|पहले लाभ और हानि में इस फसल के आंकड़े सहेजें।',
      ),
    )
  if (
    !confirm(
      t(
        'Copy saved yield and costs excluding transport? Check for example values.|सहेजी उपज और ढुलाई के बिना लागत लें? उदाहरण वाले आंकड़े जाँचें।',
      ),
    )
  )
    return
  const a = plan(i)
  Object.assign(sale(), {
    yield: a.y,
    cost: +(calc(i).cost - a.c[6] * f.area).toFixed(2),
  })
  save()
  drawMarket()
}
function importDiary() {
  const list = f.entries.filter((e) => e.amount > 0)
  if (!list.length)
    return alert(t('No expenses in Diary|डायरी में खर्च नहीं है'))
  const d = document.createElement('dialog')
  d.innerHTML =
    '<h3>' +
    t('Select expenses for this crop only|केवल इसी फसल के खर्च चुनें') +
    '</h3><p>' +
    t(
      'Exclude transport and other seasons.|ढुलाई और दूसरे मौसम का खर्च छोड़ें।',
    ) +
    '</p>' +
    list
      .map(
        (e, i) =>
          '<label><input type="checkbox" style="width:auto;display:inline" value="' +
          i +
          '"> ' +
          esc(e.date + ' · ' + e.text) +
          ' · ' +
          money(e.amount) +
          '</label>',
      )
      .join('') +
    '<button class="primary">' +
    t('Use selected total|चुना कुल लें') +
    '</button> <button>Cancel</button>'
  document.body.append(d)
  d.onclose = () => d.remove()
  d.querySelector('button').onclick = () => {
    const chosen = [...d.querySelectorAll('input:checked')]
    if (!chosen.length) return
    sale().cost = +chosen
      .reduce((n, x) => n + Number(list[x.value].amount), 0)
      .toFixed(2)
    d.close()
    save()
    drawMarket()
  }
  d.lastElementChild.onclick = () => d.close()
  d.showModal()
}
function estimate(r) {
  const v = sale(),
    m = prefs(r)
  const qty = Number(f.area) * Number(v.yield)
  if (
    !(qty > 0) ||
    !Number.isFinite(m[freightKey(r)]) ||
    !Number.isFinite(v.cost)
  )
    return null
  return qty * r.modal_price - m[freightKey(r)] - v.cost
}
function saleEdit(k, v) {
  if (v === '') delete sale()[k]
  else if (Number.isFinite(+v) && +v >= 0 && +v < 1e8) sale()[k] = +v
  else return
  save()
  drawMarket()
}
function drawMarket() {
  const v = viewPrices(),
    box = $('#rates')
  if (!v || !box) return
  const rows = v.records,
    day = (v.primary || rows)[0]?.arrival_date
  const warnings = v.incomplete
    ? day && day !== today()
      ? t(
          'Today’s prices are unavailable. Check the report date below.|आज के भाव अभी नहीं मिले। नीचे पिछली रिपोर्ट की तारीख देखें।',
        )
      : t(
          'Some reports could not be checked. Try later.|कुछ भाव अभी नहीं मिल पाए। बाद में फिर कोशिश करें।',
        )
    : ''
  const badge = v.cached
    ? 'Saved report|सहेजा भाव'
    : day === today()
      ? 'Reported today|आज दर्ज'
      : 'Earlier report|पिछला दर्ज भाव'
  const checked = v.checked
    ? new Date(v.checked * 1000).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
      })
    : '—'
  let html =
    '<h3>' +
    esc(v.query.commodity) +
    ' · ' +
    esc(v.query.district) +
    '</h3><small>' +
    t('Checked|जाँच') +
    ' ' +
    checked +
    ' IST</small>'
  if (v.townNote) html += '<p role="status">' + esc(v.townNote) + '</p>'
  if (warnings) html += '<p role="status">' + warnings + '</p>'
  if (!(v.primary || rows).length)
    html +=
      '<p>' +
      t(
        'No matching report available. Try another crop or load older dates.|भाव नहीं मिला। दूसरी फसल या पुरानी तारीखें देखें।',
      ) +
      '</p>'
  else
    html += '<div class="quoteDate">' + t(badge) + ' · ' + esc(day) + '</div>'
  html +=
    btn('Load 30 days|30 दिन के भाव लाएँ', "mandi('history')") +
    btn(
      v.watch
        ? 'Pause updates and alerts|अपडेट और अलर्ट रोकें'
        : 'Resume updates|अपडेट चालू करें',
      v.watch ? "mandi('stop')" : "mandi('start')",
    ) +
    '<p><small>AGMARKNET via data.gov.in · Government Open Data License India · India API mirror</small></p>'
  html +=
    '<details ' +
    (v.target ? 'open' : '') +
    '><summary>' +
    t('Target price email|लक्ष्य भाव का ईमेल') +
    '</summary>' +
    '<p>' +
    t(
      'One email per crop and district per day when today’s reported modal price reaches the target in any market or variety. Sent to your verified account. Saving starts automatic checks.|जिले की किसी मंडी या किस्म का आज का प्रचलित भाव लक्ष्य तक पहुँचने पर वेरिफाइड ईमेल पर दिन में एक सूचना। सहेजने पर ऑटो जाँच शुरू होगी।',
    ) +
    '</p>' +
    (v.emailReady
      ? '<form onsubmit="event.preventDefault();mandi(\'alert\')"><label>₹ / q<input id="target" type="number" step=".01" min=".01" required value="' +
        esc(v.target || '') +
        '"></label><button>' +
        t('Enable email|ईमेल चालू करें') +
        '</button></form>'
      : t(
          'Email alerts are unavailable. Contact the administrator.|ईमेल अलर्ट उपलब्ध नहीं है। व्यवस्थापक से संपर्क करें।',
        )) +
    (v.target ? btn('Remove alert|अलर्ट हटाएँ', "mandi('alert',true)") : '') +
    (v.target
      ? '<p class="quoteDate">' +
        t('Active target|चालू लक्ष्य') +
        ' · ' +
        money(v.target) +
        '/q · ' +
        (v.sent === today()
          ? t('Accepted for sending today|आज भेजने का अनुरोध स्वीकार हुआ')
          : v.delivery?.startsWith('Email') &&
              !v.delivery.startsWith('Email sent')
            ? t(
                'Email failed. Check Notifications.|ईमेल नहीं गया। सूचनाएँ देखें।',
              )
            : day !== today()
              ? t('Waiting for today’s report|आज की रिपोर्ट का इंतज़ार')
              : t('Watching today’s prices|आज के भाव की जाँच जारी')) +
        '</p>'
      : '') +
    goBtn(15) +
    '</details>'
  html += comparisonForm(v)
  if (rows.length) {
    html +=
      '<details open><summary>' +
      t('Compare net profit|मुनाफे की तुलना') +
      '</summary><p>' +
      esc(f.area) +
      ' ' +
      t(
        'acres. Enter whole-field costs once, excluding transport. Only filled estimates are ranked. Compare matching grades and varieties.|एकड़। पूरे खेत का खर्च ढुलाई छोड़कर भरें। केवल पूरे हिसाब की तुलना होगी। समान किस्म और ग्रेड मिलाएँ।',
      ) +
      '</p><div class="fields">' +
      priceInput(
        'Yield (q/acre)|उपज (क्विंटल प्रति एकड़)',
        sale().yield,
        "saleEdit('yield',this.value)",
      ) +
      priceInput(
        'Total cost excluding freight (₹)|ढुलाई छोड़कर कुल लागत (₹)',
        sale().cost,
        "saleEdit('cost',this.value)",
      ) +
      '</div>' +
      btn('Copy saved crop plan|फसल योजना से लें', 'importPlan()') +
      ' ' +
      btn('Choose diary expenses|डायरी खर्च चुनें', 'importDiary()') +
      '</details>'
    if (f.positionSource && f.coords)
      html +=
        '<a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/' +
        encodeURIComponent('APMC mandi near ' + f.district) +
        '/@' +
        encodeURIComponent(f.coords.lat) +
        ',' +
        encodeURIComponent(f.coords.lon) +
        ',11z">' +
        t(
          'Find nearby markets on Google Maps (shares field location)|Google Maps पर आसपास की मंडियाँ देखें (खेत का स्थान साझा होगा)',
        ) +
        '</a>'
    html +=
      '<div class="row">' +
      btn(
        'Nearest pinned|नजदीकी मंडी',
        "viewPrices().sort='near';drawMarket()",
      ) +
      btn(
        'Highest net|सबसे ज्यादा बचत',
        "viewPrices().sort='net';drawMarket()",
      ) +
      btn(
        '★ Favourites first|★ पसंदीदा पहले',
        "viewPrices().sort='star';drawMarket()",
      ) +
      '</div>'
    html +=
      btn(
        'Estimate distances by market town|मंडी शहर से अनुमानित दूरी',
        'townDistances(this)',
      ) +
      '<p>' +
      t(
        'Town lookup sends market names to Open-Meteo. A saved market pin takes priority. Distances are straight lines, not driving routes.|शहर खोजने पर मंडी का नाम Open-Meteo को भेजा जाएगा। सहेजे पिन को प्राथमिकता मिलेगी। दूरी सीधी है।',
      ) +
      '</p>'
    html += gradeFilter(v, rows)
    const visible = v.grade
      ? rows.filter((r) => gradeCode(r) === v.grade)
      : rows
    const sorted = visible
      .slice()
      .sort((a, b) =>
        v.sort === 'near'
          ? distance(a) - distance(b)
          : v.sort === 'star'
            ? Number(!!prefs(b).star) - Number(!!prefs(a).star)
            : (estimate(b) ?? -Infinity) - (estimate(a) ?? -Infinity),
      )
    if (v.sort === 'near' && !visible.some((r) => Number.isFinite(distance(r))))
      html +=
        '<p>' +
        t(
          'Save your field pin and pin each market once to compare distances.|दूरी के लिए खेत और मंडी के पिन एक बार सहेजें।',
        ) +
        '</p>'
    const best = visible
      .filter((r) => estimate(r) !== null)
      .sort((a, b) => estimate(b) - estimate(a))[0]
    if (best && new Set(visible.map(gradeCode)).size === 1)
      html +=
        '<div class="note">' +
        t(
          'Highest estimate among completed rows|पूरे हिसाब में सबसे अधिक अनुमान',
        ) +
        ' · ' +
        esc(
          [
            best.district,
            best.market,
            best.commodity,
            best.variety,
            best.grade,
            best.arrival_date,
          ].join(' / '),
        ) +
        ' · ' +
        money(estimate(best)) +
        '</div>'
    html += '<div class="quotes">'
    for (const r of sorted) {
      const i = rows.indexOf(r),
        m = prefs(r),
        km = distance(r),
        net = estimate(r)
      const edit = (k) => 'marketEdit(' + i + ",'" + k + "',this.value)"
      html +=
        '<section class="quote">' +
        btn(
          m.star ? '★ Saved|★ पसंदीदा' : '☆ Save market|☆ पसंदीदा बनाएं',
          edit('star'),
        ) +
        '<h3>' +
        esc(r.market + ' · ' + r.district) +
        '</h3>' +
        esc([r.commodity, r.variety, r.grade].filter(Boolean).join(' · ')) +
        '<strong class="metric">' +
        money(r.modal_price) +
        '</strong>' +
        t('Modal · ₹ per quintal|प्रचलित भाव · रुपये प्रति क्विंटल') +
        line(
          t('Min / Max|न्यूनतम / अधिकतम'),
          money(r.min_price) + ' / ' + money(r.max_price),
        ) +
        '<small>' +
        esc(r.arrival_date + ' · ' + r.source) +
        '</small>' +
        priceInput(
          'Total transport (₹)|कुल ढुलाई (₹)',
          m[freightKey(r)],
          edit('freight'),
        ) +
        (net !== null
          ? line(t('Estimated profit|अनुमानित लाभ'), money(net))
          : '') +
        btn('Pin market on map|मंडी का पिन लगाएं', 'pinMarket(' + i + ')') +
        (Number.isFinite(km)
          ? '<p>' +
            km.toFixed(1) +
            ' km · ' +
            (m.lat && m.lon
              ? t('market pin|मंडी पिन')
              : t('approx. town centre|अनुमानित शहर केंद्र')) +
            ' · ' +
            t('straight line|सीधी दूरी') +
            '</p>'
          : '') +
        '<details ' +
        (v.pin === i ? 'open' : '') +
        ' ontoggle="if(this.open && viewPrices())viewPrices().pin=' +
        i +
        '"><summary>' +
        t(
          'Set market coordinates for distance|दूरी के लिए मंडी का स्थान भरें',
        ) +
        '</summary>' +
        priceInput('Latitude|अक्षांश', m.lat, edit('lat')) +
        priceInput('Longitude|देशांतर', m.lon, edit('lon')) +
        '</details></section>'
    }
    html += '</div>'
  }
  html +=
    btn('7 days|7 दिन', 'viewPrices().days=7;drawMarket()') +
    btn('30 days|30 दिन', 'viewPrices().days=30;drawMarket()')
  const days = v.days || 7,
    cut = Date.parse(today()) - (days - 1) * 86400000,
    groups = new Map()
  for (const r of v.history) {
    if (Date.parse(r.arrival_date) < cut) continue
    const k = [r.market, r.commodity, r.variety, r.grade].join(' · ')
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push([r.arrival_date, r.modal_price])
  }
  html +=
    '<h3>' +
    days +
    ' ' +
    t('days · reported modal prices only|दिन · केवल दर्ज प्रचलित भाव') +
    '</h3>'
  if (!groups.size)
    html +=
      '<p>' +
      t(
        'No saved observations in this range. Try Load 30 days.|इस अवधि में भाव नहीं मिले। 30 दिन के भाव लाएँ।',
      ) +
      '</p>'
  v.graphs = []
  for (const [k, data] of groups) {
    data.reverse()
    const i = v.graphs.push(data.map((x) => x[1])) - 1
    html +=
      '<details ' +
      (i === 0 ? 'open' : '') +
      '><summary>' +
      esc(k) +
      '</summary>' +
      nextPrice(data) +
      bars(data) +
      btn('Use series in Research|शोध में देखें', 'marketTrend(' + i + ')') +
      '</details>'
  }
  const focus = box.contains(document.activeElement)
    ? document.activeElement.getAttribute('data-field')
    : null
  const scroll = window.scrollY
  box.innerHTML = html
  if (focus) {
    Array.from(box.querySelectorAll('[data-field]'))
      .find((x) => x.getAttribute('data-field') === focus)
      ?.focus({ preventScroll: true })
    window.scrollTo(0, scroll)
  }
}
function marketTrend(i) {
  const series = viewPrices().graphs[i]
  go(8)
  $('#series').value = series.join(', ')
  if (series.length >= 12) priceFit()
  $('#series').scrollIntoView()
}
function marketContext() {
  const v = viewPrices()
  if (!v) return undefined
  return [...v.records]
    .sort((a, b) => (estimate(b) ?? -Infinity) - (estimate(a) ?? -Infinity))
    .slice(0, 8)
    .map((r) => ({
      ...r,
      checkedIST: r.comparedAt
        ? dateText(r.comparedAt * 1000)
        : v.checked
          ? dateText(v.checked * 1000)
          : null,
      cached: r.comparedAt ? r.arrival_date !== today() : v.cached,
      unit: 'INR per quintal',
      estimatedNetINR: estimate(r),
      yieldPerAcre: sale().yield,
      totalCostExcludingFreight: sale().cost,
      totalFreight: prefs(r)[freightKey(r)],
    }))
}

async function townDistances(button) {
  if (!f.coords || !f.positionSource)
    return alert(t('Save your farm pin first.|पहले खेत का पिन सहेजें।'))
  const farm = f,
    v = viewPrices(),
    where = region(),
    seen = new Set()
  button.disabled = true
  button.textContent = t('Looking up market towns…|शहर खोज रहे हैं…')
  const clean = (x) =>
    String(x || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
  let found = 0,
    attempts = 0
  for (const r of v.records) {
    if (f !== farm || viewPrices() !== v || region() !== where) return
    const m = prefs(r)
    if (seen.has(placeKey(r)) || (m.lat && m.lon) || m.town) continue
    seen.add(placeKey(r))
    if (attempts >= 12) break
    const name = r.market
      .replace(/\s*APMC.*$/i, '')
      .replace(/\(.*/, '')
      .trim()
    attempts++
    try {
      const response = await fetch(
        'https://geocoding-api.open-meteo.com/v1/search?countryCode=IN&count=20&name=' +
          encodeURIComponent(name),
        { signal: AbortSignal.timeout(4500) },
      )
      const places = (await response.json()).results || []
      const matches = places.filter(
        (p) =>
          p.country_code === 'IN' &&
          clean(p.admin1) === clean(r.state) &&
          clean(p.admin2).replace(/district$/, '') === clean(r.district) &&
          clean(p.name) === clean(name) &&
          validPoint(p.latitude, p.longitude),
      )
      if (matches.length === 1) {
        m.town = { lat: matches[0].latitude, lon: matches[0].longitude }
        found++
      }
    } catch {}
  }
  if (f !== farm || viewPrices() !== v || region() !== where) return
  v.sort = 'near'
  v.townNote =
    t('New town estimates|नए शहर अनुमान') +
    ' ' +
    found +
    '/' +
    attempts +
    '. ' +
    t('Pin missing markets manually.|बाकी मंडियों के पिन स्वयं लगाएं।')
  save()
  drawMarket()
}
