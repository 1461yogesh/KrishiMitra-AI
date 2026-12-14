const $ = (s) => document.querySelector(s),
  main = $('main')
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
const names = [
  'Overview|मुख्य पृष्ठ',
  'My farms|मेरे खेत',
  'Crop planner|फसल योजना',
  'Profit & loss|लाभ और हानि',
  'Assistant|सहायक',
  'Weather & mandi|मौसम और मंडी',
  'Diary|डायरी',
]
const costs = [
  'Seed|बीज',
  'Field preparation|जुताई',
  'Fertiliser|खाद',
  'Water|सिंचाई',
  'Labour|मजदूरी',
  'Harvest|कटाई',
  'Transport|ढुलाई',
  'Rent, interest & other|किराया, ब्याज व अन्य',
]
const crops = [
  [
    'Wheat|गेहूँ',
    [11, 12],
    2,
    16,
    2400,
    [1800, 2500, 3500, 3200, 3200, 3100, 1200, 2500],
  ],
  [
    'Mustard|सरसों',
    [10, 11],
    1,
    6,
    5600,
    [800, 2300, 2500, 1500, 3000, 2300, 1000, 2100],
  ],
  [
    'Gram|चना',
    [10, 11],
    1,
    6,
    5200,
    [2000, 2100, 1800, 1200, 3000, 2200, 1000, 2000],
  ],
  [
    'Potato|आलू',
    [10, 11],
    3,
    85,
    1000,
    [17000, 4000, 6000, 4000, 6000, 4000, 2000, 3000],
  ],
  [
    'Paddy|धान',
    [6, 7],
    3,
    18,
    2100,
    [1400, 3200, 3500, 5200, 5200, 3200, 1300, 2500],
  ],
  [
    'Pearl millet|बाजरा',
    [6, 7],
    1,
    8,
    2100,
    [700, 1800, 1300, 800, 2200, 1600, 800, 1400],
  ],
  [
    'Maize|मक्का',
    [6, 7],
    2,
    15,
    2000,
    [1800, 2200, 3000, 2000, 3200, 2200, 1100, 1600],
  ],
  [
    'Mung bean|मूंग',
    [3, 4, 6, 7],
    1,
    4,
    6500,
    [1400, 1800, 1300, 1200, 2400, 1800, 800, 1500],
  ],
]
const fresh = () => ({
  name: 'Farm 1',
  district: '',
  state: '',
  area: 2,
  budget: 60000,
  month: 11,
  water: 2,
  crop: 0,
  plans: {},
  entries: [],
  chat: [],
})
const blank = () => ({
  theme: localStorage.kmTheme || 'leaf',
  lang: localStorage.kmLang || 'en',
  farms: [fresh()],
  i: 0,
})
let s = blank()
const t = (v) => v.split('|')[s.lang === 'hi' ? 1 : 0] || v.split('|')[0]
const rs = (n) =>
  (n < 0 ? '−' : '') + '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN')
const month = (n) =>
  new Date(2025, n - 1, 1).toLocaleString(s.lang === 'hi' ? 'hi-IN' : 'en', {
    month: 'short',
  })
const water = ['', 'Low|कम', 'Medium|मध्यम', 'High|अधिक']
const btn = (label, action, cl = '') =>
  `<button class="${cl}" onclick="${esc(action)}">${t(label)}</button>`
const goBtn = (i) => btn(names[i], 'go(' + i + ')', 'primary')
const line = (a, b) => `<div class="line"><span>${a}</span><b>${b}</b></div>`
const metric = (a, b) =>
  `<article>${t(a)}<strong class="metric">${b}</strong></article>`
const input = (k, l, v, type = 'number', extra = '') =>
  `<label>${t(l)}<input required name="${k}" type="${type}" value="${esc(v)}" ${type === 'number' ? 'min="0" max="100000000" step="0.01"' : ''} ${extra}></label>`
const select = (k, l, items, v, change = '') =>
  `<label>${t(l)}<select name="${k}" onchange="${change}">${items.map(([i, n]) => `<option value="${i}" ${i == v ? 'selected' : ''}>${esc(t(n))}</option>`).join('')}</select></label>`
let page = 0,
  f,
  dy = 0,
  dp = 0,
  online = false
const warning =
  'Planning sandbox · Illustrative crop windows, water bands, yields and prices. Verify locally before investing. See Research for separate historical estimates.|योजना अभ्यास · समय, पानी, उपज और भाव उदाहरण हैं। निवेश से पहले स्थानीय पुष्टि करें। पुराने अनुमान शोध में देखें।'
const plan = (i) =>
  f.plans[i] || { y: crops[i][3], p: crops[i][4], c: [...crops[i][5]] }
function calc(i, y = 0, p = 0) {
  const a = plan(i),
    cost = a.c.reduce((x, v) => x + v, 0) * f.area,
    q = a.y * f.area * (1 + y / 100),
    price = a.p * (1 + p / 100),
    gross = q * price
  return { cost, q, price, gross, net: gross - cost }
}
const rule = (i) => f.rules?.[i] || { months: crops[i][1], water: crops[i][2] }
const eligible = () =>
  crops
    .map((_, i) => i)
    .filter((i) => rule(i).months.includes(f.month) && rule(i).water <= f.water)
    .sort((a, b) => calc(b).net - calc(a).net)
const farmLabel = () =>
  esc(f.name) +
  ' · ' +
  esc(
    [f.city, f.district, f.state].filter(Boolean).join(', ') ||
      t('Choose location|स्थान चुनें'),
  ) +
  ' · ' +
  f.area +
  ' ' +
  t('acres|एकड़')
function home() {
  const a = calc(f.crop)
  return `<section class="hero"><div><small>KRISHIMITRA &nbsp; / &nbsp; ${t('PILOT|परीक्षण')}</small><h1 style="margin-top:15px">${t('Plan your next harvest|अगली फसल की योजना बनाएं')}</h1><p>${farmLabel()}</p>${goBtn(2)} ${btn('Edit farm|खेत बदलें', 'go(1)')}</div></section>
 <div class="note">${t(warning)}</div><h2>${t(crops[f.crop][0])} · ${t('Current plan|वर्तमान योजना')}</h2>
 <div class="grid">${metric('Available budget|कुल बजट', rs(f.budget))}${metric('Planned investment|अनुमानित लागत', rs(a.cost))}${metric('Example net result|उदाहरण में शुद्ध आय', rs(a.net))}</div>
 <div class="cols"><article><h2>${t('Your field|आपका खेत')}</h2>${line(t('Sowing month|बुवाई का महीना'), month(f.month))}${line(t('Water supply|पानी'), t(water[f.water]))}${line(t('Budget remaining|बचा बजट'), rs(f.budget - a.cost))}</article>
 <article><h2>${t('Farm tools|खेती के साधन')}</h2>${[3, 4, 5, 6].map((n, i) => line(t(['Test a price drop|भाव गिरने का असर', 'Ask in Hinglish|हिंग्लिश में पूछें', 'Check local conditions|स्थानीय जानकारी', 'Record costs and tasks|खर्च व काम लिखें'][i]), goBtn(n))).join('')}</article></div>`
}
function farms() {
  return `<article><h2>${t(names[1])}</h2><div class="row">${s.farms.map((v, i) => `<button class="${s.i === i ? 'active' : ''}" onclick="switchFarm(${i})">${esc(v.name)}</button>`).join('')}${btn('+ Add farm|+ खेत जोड़ें', 'addFarm()')}</div>
 <form onsubmit="editFarm(event)"><div class="fields">${input('name', 'Farm name|खेत का नाम', f.name, 'text', 'maxlength="60"')}${select(
   'state',
   'State / UT|राज्य',
   [['', 'Select state|राज्य चुनें'], ...states.map((x) => [x, x])],
   f.state || '',
 )}${input('previous', 'Previous crop|पिछली फसल', f.previous || 'Unknown', 'text')}${input('district', 'District|जिला', f.district, 'text', 'maxlength="60"')}${input('area', 'Area (acres)|क्षेत्रफल (एकड़)', f.area).replace('min="0"', 'min="0.01"')}${input('budget', 'Total budget (₹)|कुल बजट (₹)', f.budget)}${select(
   'month',
   'Sowing month|बुवाई का महीना',
   Array.from({ length: 12 }, (_, i) => [i + 1, month(i + 1)]),
   f.month,
 )}${select(
   'water',
   'Water available|पानी की उपलब्धता',
   water.slice(1).map((v, i) => [i + 1, v]),
   f.water,
 )}</div><button class="primary">${t('Save and compare crops|सहेजें और फसलें देखें')}</button></form></article>`
}
function switchFarm(i) {
  s.i = i
  dy = dp = 0
  render()
}
function addFarm() {
  if (s.farms.length >= 100) return alert('Farm limit reached')
  s.farms.push({ ...fresh(), name: 'Farm ' + (s.farms.length + 1) })
  switchFarm(s.farms.length - 1)
}
function editFarm(e) {
  e.preventDefault()
  if (
    !e.target.elements.state.value ||
    !e.target.elements.district.value.trim()
  )
    return alert(t('Choose state and district.|राज्य और जिला चुनें।'))
  const prev = f.state + f.district
  for (const [k, v] of new FormData(e.target))
    f[k] = ['name', 'district', 'state', 'previous'].includes(k)
      ? v.trim()
      : Number(v)
  if (prev !== f.state + f.district) {
    const keep =
      f.positionSource &&
      confirm(
        t(
          'Keep the saved field point for this district?|इस जिले के लिए सहेजा GPS स्थान रखें?',
        ),
      )
    if (!keep) clearPosition(f)
    else {
      delete f.city
      delete f.lookupNote
      delete f.mapPoint
    }
    delete f.weather
    delete f.rules
    delete f.history
  }
  f.locationReviewed = true
  go(2)
}
function choose(i) {
  f.crop = Number(i)
  dy = dp = 0
  go(3)
}
function planner() {
  const ids = eligible(),
    fit = ids.filter((i) => calc(i).cost <= f.budget)
  return `<h2>${t(names[2])}</h2>${farmLabel()} · ${month(f.month)} · ${rs(f.budget)} ${btn('Edit|बदलें', 'go(1)')}
 <div class="note">${t(warning)}</div><p>${t('Filtered by example sowing month and water supply, sorted by base net income. This list uses saved planning rules. Check the separate district model below. Edit assumptions in Profit & loss.|उदाहरण के महीने और पानी से छंटाई, फिर शुद्ध आय के अनुसार क्रम। जिला और मिट्टी गणना में शामिल नहीं हैं। लाभ और हानि में आंकड़े बदलें।')}</p>
 ${fit.length ? '' : `<article>${t('No full-field option fits all three limits. Review month, water and budget.|महीने, पानी और बजट के अनुसार पूरे खेत के लिए कोई विकल्प नहीं मिला।')}</article>`}
 <div class="grid">${ids
   .map((i) => {
     const a = calc(i),
       c = crops[i]
     return `<article><small>${t(a.cost <= f.budget ? 'Within budget|बजट में' : 'Over budget|बजट से अधिक')}</small><h2>${t(c[0])}</h2>${line(t('Sowing|बुवाई'), rule(i).months.map(month).join(', '))}${line(t('Water need|पानी की जरूरत'), t(water[rule(i).water]))}${line(t('Investment|लागत'), rs(a.cost))}${line(t('Base net|शुद्ध आय'), rs(a.net))}<br>${btn('Review costs →|लागत देखें →', 'choose(' + i + ')', 'primary')}</article>`
   })
   .join(
     '',
   )}</div>${fit.length >= 2 ? splitPlan(fit[0], fit[1]) : ''}${goBtn(3)}`
}
function splitPlan(i, j) {
  const a = calc(i),
    b = calc(j)
  return `<article><h2>${t('Compare a 50/50 split|आधे-आधे खेत का विकल्प')}</h2>${t(crops[i][0])} + ${t(crops[j][0])} · ${f.area / 2} ${t('acres each, assuming proportional costs|एकड़ प्रत्येक, समान अनुपात में खर्च मानकर')}${line(t('Total cost|कुल लागत'), rs((a.cost + b.cost) / 2))}${line(t('Base net|शुद्ध आय'), rs((a.net + b.net) / 2))}</article><br>`
}
function finance() {
  const a = plan(f.crop)
  return `<h2>${farmLabel()} · ${t(crops[f.crop][0])}</h2><div class="note">${t(warning)}</div>
 ${select(
   'crop',
   'Crop|फसल',
   crops.map((c, i) => [i, c[0]]),
   f.crop,
   'choose(this.value)',
 )}
 <div class="cols"><article><h2>${t('Inputs per acre|प्रति एकड़ आंकड़े')}</h2><form onsubmit="updatePlan(event)"><div class="fields">${input('y', 'Yield (quintals)|उपज (क्विंटल)', a.y)}${input('p', 'Price (₹/quintal)|भाव (₹/क्विंटल)', a.p)}${costs.map((l, i) => input('c' + i, l, a.c[i])).join('')}</div><button class="primary">${t('Save & calculate|सहेजें और गणना करें')}</button></form></article>
 <article><h2>${t('What if conditions change?|अगर हालात बदल जाएं?')}</h2>${['Yield change|उपज में बदलाव', 'Price change|भाव में बदलाव'].map((l, i) => `<label>${t(l)} <output id="o${i}"></output><input aria-label="${t(l)}" type="range" min="-100" max="100" value="${i ? dp : dy}" oninput="${i ? 'dp' : 'dy'}=+this.value;result()"></label>`).join('')}<div id="result"></div>${btn('Reset sliders|रीसेट', 'dy=dp=0;render()')} ${btn('Print / PDF|प्रिंट / PDF', 'print()')}</article></div>`
}
function updatePlan(e) {
  e.preventDefault()
  const data = new FormData(e.target)
  f.plans[f.crop] = {
    y: +data.get('y'),
    p: +data.get('p'),
    c: costs.map((_, i) => +data.get('c' + i)),
  }
  save()
  result()
}
function result() {
  const a = calc(f.crop, dy, dp)
  $('#o0').value = dy + '%'
  $('#o1').value = dp + '%'
  $('#result').innerHTML =
    line(t('Production (quintals)|उत्पादन (क्विंटल)'), a.q.toFixed(2)) +
    line(t('Revenue|बिक्री'), rs(a.gross)) +
    line(t('Investment|लागत'), rs(a.cost)) +
    line(t('Budget left|बचा बजट'), rs(f.budget - a.cost)) +
    `<div class="note">${t('Net result|शुद्ध परिणाम')}<b class="metric ${a.net < 0 ? 'loss' : ''}">${rs(a.net)}</b></div>` +
    line('ROI', a.cost ? ((100 * a.net) / a.cost).toFixed(1) + '%' : '—') +
    line(
      t('Break-even ₹/quintal|लागत वसूली भाव ₹/क्विंटल'),
      a.q ? (Math.ceil((a.cost / a.q) * 100) / 100).toFixed(2) : '—',
    ) +
    line(
      t('Break-even quintals|लागत वसूली उपज (क्विंटल)'),
      a.price ? (Math.ceil((100 * a.cost) / a.price) / 100).toFixed(2) : '—',
    ) +
    [-25, 0, 15]
      .map((n) =>
        line(
          t('Yield & price|उपज और भाव') + ' ' + n + '%',
          rs(calc(f.crop, n, n).net),
        ),
      )
      .join('') +
    '<p>' +
    t(
      'Scenarios use saved inputs. They are examples, not probability bounds.|ये सहेजे आंकड़ों पर आधारित उदाहरण हैं। वास्तविक नुकसान ज्यादा हो सकता है।',
    ) +
    '</p>'
}
function diary() {
  const total = f.entries.reduce((n, e) => n + e.amount, 0)
  return `<article><h2>${t(names[6])} · ${esc(f.name)}</h2><p>${t('Recorded expenses across all dates|सभी तारीखों का दर्ज खर्च')} <b>${rs(total)}</b></p>
 <form onsubmit="addEntry(event)"><div class="fields">${input('date', 'Date|तारीख', today(), 'date')}${input('text', 'Task or expense|काम या खर्च', '', 'text', 'maxlength="180"')}${input('amount', 'Actual cost (₹, zero for tasks)|वास्तविक खर्च (₹, काम के लिए शून्य)', 0)}</div><button class="primary">${t('Add entry|जोड़ें')}</button></form>
 ${f.entries.map((v, i) => line(esc(v.date) + ' · ' + esc(taskTitle(v)) + ' · ' + rs(v.amount), (v.done ? '✓ ' : '') + btn('Edit|बदलें', 'editTask(' + i + ')') + ' ' + btn('Toggle done|स्थिति बदलें', 'f.entries[' + i + '].done=!f.entries[' + i + '].done;render()') + ' ' + btn('Delete|हटाएं', 'removeEntry(' + i + ')'))).join('')}</article>`
}
function removeEntry(i) {
  if (confirm(t('Delete entry?|हटाएं?'))) {
    f.entries.splice(i, 1)
    render()
  }
}
function addEntry(e) {
  e.preventDefault()
  const v = Object.fromEntries(new FormData(e.target))
  f.entries.push({
    ...v,
    id: crypto.randomUUID?.() || String(Date.now()),
    amount: +v.amount,
    done: +v.amount > 0,
  })
  f.calendarMonth = v.date.slice(0, 7)
  f.entries.sort((a, b) => a.date.localeCompare(b.date))
  render()
}
function assistant() {
  return `<article><h2>KrishiMitra · ${t(names[4])}</h2><small>${online ? t('Gemini optional. If unavailable, the basic calculator answers instead.|Gemini वैकल्पिक है। अनुपलब्ध होने पर बेसिक सहायक जवाब देगा।') : t('Local calculator only|केवल स्थानीय गणना')}</small>
 <p>${t('Ask about cost, profit, loss or crop options in Hindi, English or Hinglish. Local replies use saved examples.|खर्च, लाभ, नुकसान या फसल के विकल्प हिंदी, अंग्रेजी या हिंग्लिश में पूछें। स्थानीय जवाब सहेजे उदाहरणों पर आधारित हैं।')}</p>
 <div class="row">${['Kitna kharcha hoga?', 'Loss kitna hoga?', 'Kaunsi crop?'].map((q) => btn(q, "ask('" + q + "')")).join('')}</div>
 <div id="messages">${f.chat.map((v, i) => `<div class="bubble ${v.me ? 'me' : ''}">${esc(v.text)} ${!v.me && window.speechSynthesis ? btn('Listen|सुनें', 'speak(' + i + ')') : ''}</div>`).join('')}</div>
 <form onsubmit="event.preventDefault();ask(this.q.value)"><label>${t('Your question|आपका सवाल')}<input name="q" required maxlength="1200" autocomplete="off"></label><br>
 ${online ? `<label><input id="ai" type="checkbox" style="width:auto;display:inline">${t('Use Gemini for this message. Sends question, recent chat, plan and viewed market estimates to Google.|इस सवाल के लिए Gemini इस्तेमाल करें। सवाल, हाल की चैट, योजना और देखे गए मंडी अनुमान Google को भेजी जाएगी।')}</label>` : ''}
 <button class="primary">${t('Send|भेजें')}</button></form><br> ${voiceToolbar()} ${btn('Voice input|बोलें', 'listen()')} ${btn('Clear chat|चैट हटाएं', 'clearChat()')}<p>${t('Voice may use your browser’s online speech service. Avoid private details. Verify advice with a local agricultural expert.|आवाज के लिए ब्राउज़र की ऑनलाइन सेवा इस्तेमाल हो सकती है। निजी जानकारी न दें। स्थानीय कृषि विशेषज्ञ से सलाह की पुष्टि करें।')}</p></article>`
}
function clearChat() {
  if (confirm(t('Clear chat?|चैट हटाएं?'))) {
    f.chat = []
    render()
  }
}
function local(q) {
  const a = calc(f.crop),
    hi = /[ऀ-ॿ]/.test(q),
    hing = /kitna|kaun|konsi|kharcha|munafa|hoga|fasal|nuksan|lagat/i.test(q)
  const say = (en, h, hg) => (hi ? h : hing ? hg : t(en + '|' + h))
  const prefix =
    say('Example', 'उदाहरण', 'Example') + ' · ' + t(crops[f.crop][0]) + ' · '
  if (/loss|nuks|नुकसान|हानि|ghata/i.test(q))
    return (
      prefix +
      say(
        'If yield and price both fall 25%, net is ',
        'उपज और भाव दोनों 25% घटें तो शुद्ध परिणाम ',
        'Upaj aur bhaav dono 25% gire toh net ',
      ) +
      rs(calc(f.crop, -25, -25).net)
    )
  if (/crop|fasal|फसल|बुवाई|kaun|konsi/i.test(q))
    return (
      say(
        'Planning options for saved month, water and budget',
        'सहेजे महीने, पानी और बजट के उदाहरण',
        'Saved mahine, paani aur budget ke options',
      ) +
      ' · ' +
      (eligible()
        .filter((i) => calc(i).cost <= f.budget)
        .map((i) => t(crops[i][0]))
        .join(', ') || '—')
    )
  if (
    /cost|profit|budget|kharch|munafa|lagat|लागत|खर्च|लाभ|मुनाफा|फायदा/i.test(q)
  )
    return (
      prefix +
      say('Cost', 'लागत', 'Kharcha') +
      ' ' +
      rs(a.cost) +
      ' · ' +
      say('Net', 'शुद्ध आय', 'Bachat') +
      ' ' +
      rs(a.net)
    )
  return say(
    'Local mode covers crop options, costs and loss scenarios. Use Gemini for other questions.',
    'स्थानीय मोड में फसल, लागत या नुकसान पूछें। बाकी सवालों के लिए Gemini जोड़ें।',
    'Local mode mein crop, kharcha ya loss poochho. Baaki sawaalon ke liye Gemini jodo.',
  )
}
async function ask(q) {
  endVoice()
  if (!q.trim()) return
  const use = $('#ai')?.checked,
    owner = f,
    history = f.chat
  const payload = {
    question: q,
    state: f.state,
    soil: f.soil,
    previous: f.previous,
    replyLanguage: s.voice || 'Match question',
    history: history.slice(-6),
    district: f.district,
    acres: f.area,
    budget: f.budget,
    month: f.month,
    water: t(water[f.water]),
    crop: t(crops[f.crop][0]),
    example: calc(f.crop),
    datedMarketEstimates: marketContext(),
  }
  if (use && !payload.datedMarketEstimates && owner.lastCrop && me) {
    const where = region()
    try {
      const v = await api('mandi', {
        state: owner.state,
        district: owner.district,
        commodity: owner.lastCrop,
        action: 'read',
      })
      if (owner !== f || page !== 4 || where !== region() || !$('#ai')?.checked)
        return
      marketViews.set(owner, { ...v, region: where })
      payload.datedMarketEstimates = marketContext()
    } catch {}
    if (owner !== f || page !== 4 || where !== region() || !$('#ai')?.checked)
      return
  }
  const file = $('#photo')?.files[0]
  if (file && !use)
    return alert(
      t('Enable Gemini to send the photo|फोटो भेजने के लिए Gemini चुनें'),
    )
  if (file) {
    try {
      payload.image = await resizePhoto(file)
    } catch (e) {
      return fail(e)
    }
  }
  if (owner !== f || page !== 4 || history !== f.chat) return
  history.push({ me: true, text: q })
  const basic = local(q)
  const answer = { text: use ? '…' : basic }
  history.push(answer)
  render()
  if (use) {
    try {
      answer.text = 'Gemini · ' + (await api('chat', payload)).answer
    } catch (err) {
      const reason =
        err.status === 429
          ? t('Request limit reached|अनुरोध सीमा पूरी हुई')
          : t('Gemini unavailable|Gemini उपलब्ध नहीं है')
      answer.text =
        reason + ' · ' + t('Basic assistant|बेसिक सहायक') + ' · ' + basic
      if (file)
        answer.text += t(' Photo not analysed.| फोटो का विश्लेषण नहीं हुआ।')
    }
    save()
    if (page === 4 && owner === f) render()
  }
  if (
    page === 4 &&
    owner === f &&
    s.readAloud &&
    history === f.chat &&
    history.at(-1) === answer
  )
    speak(history.length - 1)
  if (page === 4 && owner === f)
    $('[name=q]').scrollIntoView({ block: 'nearest' })
}
function markets() {
  return `<div><article><h2>${t('7-day forecast|7 दिन का मौसम')}</h2><p>Open-Meteo · ${esc(f.district)}</p>${btn('Load forecast|मौसम देखें', 'weather()', 'primary')}<div id="forecast"></div>${me ? goBtn(15) : ''}</article>
</div>${marketPanel()}
 <article><h2>${t('Government services|सरकारी सेवाएं')}</h2><div class="row"><a href="https://pmkisan.gov.in/">PM-KISAN</a><a href="https://pmfby.gov.in/">PMFBY</a><a href="https://soilhealth.dac.gov.in/">Soil Health Card</a><a href="https://agmarknet.gov.in/">AGMARKNET</a></div></article>`
}
