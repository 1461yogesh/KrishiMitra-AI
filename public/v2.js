// Boundary geometry stays on the device until the account workspace is saved.
function measureField(vertices) {
  if (
    !Array.isArray(vertices) ||
    vertices.length < 3 ||
    vertices.length > 100 ||
    vertices.some((p) => !validPoint(p.lat, p.lon))
  )
    return null
  const origin = vertices[0],
    scale = (Math.PI * 6371008.8) / 180
  const cos = Math.cos(
    (vertices.reduce((s, p) => s + p.lat, 0) * Math.PI) / 180 / vertices.length,
  )
  const xy = vertices.map((p) => [
    (p.lon - origin.lon) * scale * cos,
    (p.lat - origin.lat) * scale,
  ])
  const turn = (a, b, c) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  let area = 0,
    length = 0
  for (let i = 0; i < xy.length; i++) {
    const a = xy[i],
      b = xy[(i + 1) % xy.length]
    const dist = Math.hypot(a[0] - b[0], a[1] - b[1])
    if (dist < 0.25 || Math.hypot(...a) > 20000) return null
    length += dist
    area += a[0] * b[1] - a[1] * b[0]
    for (let j = i + 2; j < xy.length; j++) {
      if (!i && j === xy.length - 1) continue
      const c = xy[j],
        d = xy[(j + 1) % xy.length]
      if (
        [0, 1].some(
          (k) =>
            Math.max(a[k], b[k]) < Math.min(c[k], d[k]) ||
            Math.max(c[k], d[k]) < Math.min(a[k], b[k]),
        )
      )
        continue
      if (
        turn(a, b, c) * turn(a, b, d) <= 0 &&
        turn(c, d, a) * turn(c, d, b) <= 0
      )
        return null
    }
  }
  const sqm = Math.abs(area) / 2
  return sqm >= 1 ? { sqm, acres: sqm / 4046.8564224, length } : null
}
function outlineText(m) {
  return (
    m.acres.toFixed(3) +
    ' ' +
    t('acres|एकड़') +
    ' · ' +
    (m.sqm / 10000).toFixed(4) +
    ' ha · ' +
    Math.round(m.sqm) +
    ' m² · ' +
    t('Perimeter|परिधि') +
    ' ' +
    Math.round(m.length) +
    ' m'
  )
}
function boundaryPanel() {
  const m = measureField(f.boundary)
  return heading(
    'Field boundary|खेत की सीमा',
    '<p>' +
      t(
        'Tap the corners in order. Measurements are approximate. Keep your official land record for verification.|क्रम से कोनों पर टैप करें। यह अनुमान है। आधिकारिक माप के लिए भूमि रिकॉर्ड देखें।',
      ) +
      '</p>' +
      (m ? '<div class="v2note">' + outlineText(m) + '</div>' : '') +
      btn(
        m ? 'Edit boundary|सीमा बदलें' : 'Draw boundary|सीमा बनाएँ',
        'openPicker(null,true)',
        'primary',
      ) +
      (m
        ? ' ' +
          btn('Use measured area|यह क्षेत्रफल लगाएँ', 'applyArea()') +
          ' ' +
          btn('Remove boundary|सीमा हटाएँ', 'removeBoundary()')
        : ''),
  )
}
function applyArea() {
  const m = measureField(f.boundary)
  if (!m || m.acres < 0.01)
    return alert(
      t('This area is below 0.01 acre.|क्षेत्रफल 0.01 एकड़ से कम है।'),
    )
  const area = +m.acres.toFixed(2)
  if (
    !confirm(
      t(
        'Update planning area? This changes cost and yield estimates.|योजना का क्षेत्रफल बदलें? लागत और उत्पादन के अनुमान बदलेंगे।',
      ) +
        ' ' +
        f.area +
        ' → ' +
        area,
    )
  )
    return
  f.area = area
  $('[name=area]').value = area
  save()
}
function removeBoundary() {
  if (
    !confirm(
      t(
        'Remove only the outline? The planning area will stay unchanged.|केवल सीमा हटाएँ? योजना का क्षेत्रफल नहीं बदलेगा।',
      ),
    )
  )
    return
  delete f.boundary
  save()
  render()
}
function outlineEditor(p) {
  const d = p.dialog
  p.vertices = (p.farm.boundary || []).slice()
  $('#mapTitle').textContent =
    t('Draw boundary|सीमा बनाएँ') + ' · ' + p.farm.name
  d.querySelector('p').textContent = t(
    'Tap each corner once. Drag to pan. The last edge closes automatically. Undo to correct a point.|हर कोना एक बार चुनें। नक्शा खिसकाने के लिए खींचें। आखिरी रेखा अपने आप जुड़ेगी।',
  )
  d.querySelector('.fields').hidden = true
  d.querySelector('small').textContent = t(
    'Approximate area only. Map tiles share the viewed region with OpenStreetMap. Saving leaves your field pin and planning area unchanged.|क्षेत्रफल अनुमानित है। नक्शे का क्षेत्र OpenStreetMap को दिखता है। पिन और योजना का क्षेत्रफल नहीं बदलेंगे।',
  )
  $('#toggleGoogle')?.remove()
  $('#marker').hidden = true
  $('#centrePin').textContent = t('Add centre point|बीच का बिंदु जोड़ें')
  $('#centrePin').insertAdjacentHTML(
    'afterend',
    '<button id="undoPoint">' +
      t('Undo|पिछला हटाएँ') +
      '</button><button id="clearPoints">' +
      t('Start over|फिर बनाएँ') +
      '</button>',
  )
  $('#undoPoint').onclick = () => {
    p.vertices.pop()
    drawMap()
  }
  $('#clearPoints').onclick = () => {
    p.vertices = []
    drawMap()
  }
  $('#fieldMap').insertAdjacentHTML(
    'beforeend',
    '<svg id="outline" aria-hidden="true"></svg>',
  )
  $('#commitPin').textContent = t('Save boundary|सीमा सहेजें')
  $('#commitPin').onclick = () => {
    if (f !== p.farm || !measureField(p.vertices)) return
    f.boundary = p.vertices.slice()
    save()
    p.dialog.close()
    const section = $('#boundaryPanel')
    if (section) section.innerHTML = boundaryPanel()
  }
  if (p.vertices.length) {
    p.lat = p.vertices.reduce((n, v) => n + v.lat, 0) / p.vertices.length
    p.lon = p.vertices.reduce((n, v) => n + v.lon, 0) / p.vertices.length
    p.z = 19
    while (p.z > 4) {
      const [x, y] = project(p.lat, p.lon, p.z)
      if (
        p.vertices.every((v) => {
          const [a, b] = project(v.lat, v.lon, p.z)
          return (
            Math.abs(a - x) < $('#fieldMap').clientWidth * 0.42 &&
            Math.abs(b - y) < $('#fieldMap').clientHeight * 0.42
          )
        })
      )
        break
      p.z--
    }
  }
}
function plotOutline(p, left, top) {
  const pts = p.vertices.map((v) => {
    const [x, y] = project(v.lat, v.lon, p.z)
    return [x - left, y - top]
  })
  const m = measureField(p.vertices)
  $('#outline').innerHTML =
    '<polygon points="' +
    pts.map((a) => a.join(',')).join(' ') +
    '" fill="' +
    (m ? '#0ca86755' : '#c2642433') +
    '" stroke="' +
    (m ? '#00784a' : '#a44911') +
    '" stroke-width="3"/>' +
    pts
      .map(
        ([x, y], i) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="6" fill="' +
          (i ? '#126747' : '#e78313') +
          '" stroke="white" stroke-width="2"/>',
      )
      .join('')
  $('#commitPin').disabled = !m
  $('#undoPoint').disabled = !pts.length
  mapNote(
    p,
    pts.length +
      ' / 100 · ' +
      (m
        ? outlineText(m)
        : pts.length < 3
          ? t('Choose at least 3 corners.|कम से कम 3 कोने चुनें।')
          : t(
              'Check for crossed edges, repeated points or an oversized field.|रेखाओं का काटना, दोहराए बिंदु या बहुत बड़ा क्षेत्र जाँचें।',
            )),
  )
}
const dayShift = (date, n) =>
  new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000)
    .toISOString()
    .slice(0, 10)
function cycleSteps(start, end) {
  const span = Math.round((Date.parse(end) - Date.parse(start)) / 86400000)
  if (!Number.isFinite(span) || span < 1 || span > 730) return []
  const stages = [
    [0, 'Sowing|बुवाई'],
    [0.16, 'Review emergence and gaps|अंकुरण और खाली जगह जाँचें'],
    [0.4, 'Review water and field conditions|पानी और खेत की स्थिति देखें'],
    [0.65, 'Record crop growth and costs|बढ़वार और खर्च लिखें'],
    [0.9, 'Plan sale and transport|बिक्री और ढुलाई की योजना'],
    [1, 'Expected harvest|अनुमानित कटाई'],
  ]
  return stages
    .filter(([r]) => span >= 10 || r === 0 || r === 1)
    .map(([r, title]) => ({
      date: dayShift(start, Math.round(span * r)),
      text: t(crops[f.crop][0]) + ' · ' + t(title),
      stage: title,
      cycleCrop: f.crop,
    }))
}
function taskTitle(x) {
  return x.stage && crops[x.cycleCrop]
    ? t(crops[x.cycleCrop][0]) + ' · ' + t(x.stage)
    : x.text
}
function previewCycle(form) {
  const dates = cycleSteps(form.elements.start.value, form.elements.end.value)
  $('#cyclePreview').innerHTML = dates
    .map((x) => line(esc(taskTitle(x)), esc(x.date)))
    .join('')
}
function addCycle(e) {
  e.preventDefault()
  const { start, end } = fields(e),
    steps = cycleSteps(start, end)
  if (!steps.length)
    return alert(
      t(
        'Choose a harvest 1–730 days after sowing.|कटाई बुवाई के 1–730 दिन बाद चुनें।',
      ),
    )
  const cycle = f.crop + '-' + start + '-' + end
  if (f.entries.some((x) => x.cycle === cycle))
    return alert(t('Already added.|पहले से जोड़ा है।'))
  steps.forEach((x, i) =>
    f.entries.push({ ...x, cycle, amount: 0, id: cycle + '-' + i }),
  )
  f.entries.sort((a, b) => a.date.localeCompare(b.date))
  f.calendarMonth = start.slice(0, 7)
  render()
  $('#calendarView').scrollIntoView()
}
function calendarView() {
  const key = f.calendarMonth || today().slice(0, 7),
    start = key + '-01',
    d = new Date(start + 'T00:00:00Z')
  const first = d.getUTCDay(),
    end = new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
    ).getUTCDate()
  const dates = f.entries.filter((x) => x.date.startsWith(key + '-'))
  const days = Array.from({ length: end }, (_, i) => {
    const date = dayShift(start, i),
      items = dates.filter((x) => x.date === date)
    return (
      '<button class="' +
      (date === today() ? 'now ' : '') +
      (items.length ? 'hasday' : '') +
      '" onclick="showDate(\'' +
      date +
      '\')" title="' +
      esc(items.map((x) => taskTitle(x)).join(' · ')) +
      '">' +
      (i + 1) +
      (items.length ? '<i>' + items.length + '</i>' : '') +
      '</button>'
    )
  })
  return (
    '<section id="calendarView">' +
    heading(
      'Crop calendar|फसल कैलेंडर',
      '<div class="kmhead">' +
        btn('‹', 'shiftMonth(-1)') +
        '<b>' +
        esc(
          d.toLocaleDateString(s.lang === 'hi' ? 'hi-IN' : 'en-IN', {
            timeZone: 'UTC',
            month: 'long',
            year: 'numeric',
          }),
        ) +
        '</b>' +
        btn('›', 'shiftMonth(1)') +
        btn('Today|आज', 'shiftMonth(0)') +
        '</div><div class="daygrid">' +
        t('Su Mo Tu We Th Fr Sa|र सो मं बु गु शु श')
          .split(' ')
          .map((x) => '<b>' + x + '</b>')
          .join('') +
        '<span></span>'.repeat(first) +
        days.join('') +
        '</div><p>' +
        t(
          'Select a date to add or review tasks.|काम जोड़ने या देखने के लिए तारीख चुनें।',
        ) +
        '</p><div id="daytasks">' +
        dates
          .map((x) =>
            line(esc(taskTitle(x)), esc(x.date) + (x.done ? ' ✓' : '')),
          )
          .join('') +
        '</div>',
    ) +
    '</section>'
  )
}
function showDate(date) {
  $('[name=date]').value = date
  const items = f.entries
    .map((x, i) =>
      x.date === date
        ? line(
            esc(taskTitle(x)),
            btn(
              x.done ? 'Reopen|फिर खोलें' : 'Done|पूरा हुआ',
              'toggleTask(' + i + ')',
            ),
          )
        : '',
    )
    .join('')
  $('#daytasks').innerHTML =
    '<b>' +
    esc(date) +
    '</b> ' +
    btn('Add task|काम जोड़ें', "$('[name=text]').focus()") +
    items
}
function toggleTask(i) {
  const x = f.entries[i]
  x.done = !x.done
  render()
  showDate(x.date)
}
function shiftMonth(delta) {
  const d = new Date((f.calendarMonth || today().slice(0, 7)) + '-01T00:00:00Z')
  d.setUTCMonth(d.getUTCMonth() + delta)
  f.calendarMonth = delta ? d.toISOString().slice(0, 7) : today().slice(0, 7)
  render()
}
let recognition = null
function endVoice() {
  if (recognition) {
    const r = recognition
    recognition = null
    try {
      r.abort()
    } catch {}
  }
  window.speechSynthesis?.cancel()
}
function speak(i) {
  if (!window.speechSynthesis || !f.chat[i]) return
  endVoice()
  const u = new SpeechSynthesisUtterance(f.chat[i].text)
  u.lang = s.voice ? voiceCode() : /[ऀ-ॿ]/.test(u.text) ? 'hi-IN' : 'en-IN'
  speechSynthesis.speak(u)
}
function listen() {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition
  const msg = $('#micStatus'),
    input = $('[name=q]')
  if (!R) {
    msg.textContent = t(
      'Use keyboard dictation or type on this browser.|कीबोर्ड से बोलें या लिखें।',
    )
    return
  }
  if (recognition) {
    recognition.stop()
    return
  }
  endVoice()
  const r = (recognition = new R()),
    base = input.value.trim()
  r.lang = voiceCode()
  r.interimResults = true
  msg.textContent = t(
    'Listening… tap again to finish.|सुन रहे हैं… पूरा करने के लिए फिर दबाएँ।',
  )
  r.onresult = (e) => {
    if (recognition !== r || !input.isConnected) return
    const text = Array.from(e.results, (x) => x[0].transcript).join(' ')
    input.value = (base + ' ' + text).trim().slice(0, 1200)
  }
  r.onerror = () => {
    if (recognition === r)
      msg.textContent = t(
        'Check microphone permission and connectivity.|माइक अनुमति और इंटरनेट जाँचें।',
      )
  }
  r.onend = () => {
    if (recognition === r) {
      recognition = null
      if (msg.textContent.includes('…'))
        msg.textContent = t(
          'Review your question before sending.|भेजने से पहले सवाल जाँचें।',
        )
    }
  }
  try {
    r.start()
  } catch {
    recognition = null
    msg.textContent = t('Could not start microphone.|माइक चालू नहीं हुआ।')
  }
}
function voiceToolbar() {
  return (
    '<p role="status" id="micStatus"></p>' +
    btn('Stop audio|आवाज़ रोकें', "endVoice();$('#micStatus').textContent=''") +
    (window.speechSynthesis
      ? '<label><input type="checkbox" style="width:auto;display:inline" ' +
        (s.readAloud ? 'checked' : '') +
        ' onchange="s.readAloud=this.checked;save();if(!this.checked)endVoice()"> ' +
        t('Read new replies aloud|नए जवाब बोलकर सुनाएँ') +
        '</label>'
      : '')
  )
}
function comparisonForm(v) {
  const options = {
    hathras: ['Mathura', 'Agra', 'Aligarh', 'Etah'],
    mathura: ['Hathras', 'Agra', 'Aligarh'],
    agra: ['Mathura', 'Hathras', 'Firozabad'],
    aligarh: ['Hathras', 'Mathura', 'Bulandshahr'],
  }
  const districts =
    f.state === 'Uttar Pradesh' ? options[f.district.toLowerCase()] || [] : []
  return (
    '<section class="v2note"><h3>' +
    t('Compare other districts|दूसरे जिलों की तुलना') +
    '</h3><p>' +
    t(
      'Add up to three districts in this state. Compare the same grade and date. Extra searches do not start alerts.|इसी राज्य के तीन जिले तक जोड़ें। एक ही तारीख और ग्रेड के भाव मिलाएँ। इन खोजों से अलर्ट शुरू नहीं होंगे।',
    ) +
    '</p><form onsubmit="compareDistrict(event)"><div class="row"><input required name="other" maxlength="70" list="districtOptions" aria-label="District" placeholder="' +
    t('District in English|जिला अंग्रेजी में') +
    '"><datalist id="districtOptions">' +
    districts.map((x) => '<option value="' + x + '"></option>').join('') +
    '</datalist><button class="primary">' +
    t('Compare|तुलना करें') +
    '</button></div></form><p id="compareMsg" role="status">' +
    esc(v.extraNote || '') +
    '</p>' +
    (v.extra || [])
      .map((x, i) => btn(esc(x.district) + ' ×', 'dropDistrict(' + i + ')'))
      .join(' ') +
    '</section>'
  )
}
function mergePrices(v) {
  v.primary ??= v.records.slice()
  v.records = [...v.primary, ...v.extra.flatMap((x) => x.records)]
  drawMarket()
}
function dropDistrict(i) {
  const v = viewPrices()
  v.extra.splice(i, 1)
  v.extraNote = ''
  mergePrices(v)
}
async function compareDistrict(e) {
  e.preventDefault()
  const form = e.target,
    district = form.elements.other.value.trim(),
    v = viewPrices(),
    msg = $('#compareMsg')
  const norm = (x) => x.trim().toLowerCase()
  v.extra ??= []
  if (
    !/^[a-zA-Z .()'-]+$/.test(district) ||
    v.extra.length >= 3 ||
    [f.district, ...v.extra.map((x) => x.district)].some(
      (x) => norm(x) === norm(district),
    )
  ) {
    msg.textContent = t(
      'Choose a different district in English. Limit 3.|अलग जिला अंग्रेजी में लिखें। अधिकतम तीन।',
    )
    return
  }
  form.querySelector('button').disabled = true
  msg.textContent = t('Looking for dated reports…|भाव खोज रहे हैं…')
  try {
    const result = await api('compare', {
      state: f.state,
      district,
      commodity: v.query.commodity,
    })
    if (v !== viewPrices() || !form.isConnected) return
    if (!result.records.length) {
      msg.textContent = result.incomplete
        ? t('Search incomplete. Retry later.|खोज अधूरी रही। फिर कोशिश करें।')
        : t(
            'No report found. Check the spelling and dates.|रिपोर्ट नहीं मिली। नाम और तारीख जाँचें।',
          )
      return
    }
    v.extra.push({
      district,
      records: result.records.map((x) => ({
        ...x,
        comparedAt: result.checked,
      })),
    })
    v.extraNote = result.incomplete
      ? t('Some reports were unavailable.|कुछ रिपोर्ट उपलब्ध नहीं थीं।')
      : ''
    mergePrices(v)
  } catch (err) {
    msg.textContent = err.message
  } finally {
    form.querySelector('button').disabled = false
  }
}
function editTask(i) {
  const task = f.entries[i],
    farm = f
  const d = document.createElement('dialog')
  d.className = 'picker'
  d.innerHTML =
    '<h2>' +
    t('Edit diary entry|डायरी बदलें') +
    '</h2><form>' +
    field('when', 'Date|तारीख', task.date, 'date', 'required') +
    field(
      'title',
      'Task or expense|काम या खर्च',
      taskTitle(task),
      'text',
      'required maxlength="180"',
    ) +
    field(
      'amount',
      'Cost (₹)|खर्च (₹)',
      task.amount,
      'number',
      'min="0" max="100000000" step="0.01" required',
    ) +
    '<button class="primary">' +
    t('Save changes|बदलाव सहेजें') +
    '</button><button type="button">' +
    t('Cancel|रद्द करें') +
    '</button></form>'
  document.body.append(d)
  d.onclose = () => d.remove()
  d.querySelector('[type=button]').onclick = () => d.close()
  d.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    if (farm !== f) return d.close()
    const v = fields(e)
    if (!v.title.trim()) return
    if (v.title.trim() !== taskTitle(task)) {
      delete task.stage
      delete task.cycleCrop
    }
    Object.assign(task, {
      date: v.when,
      text: v.title.trim(),
      amount: +v.amount,
    })
    f.entries.sort((a, b) => a.date.localeCompare(b.date))
    f.calendarMonth = v.when.slice(0, 7)
    d.close()
    render()
  }
  d.showModal()
}
function gradeCode(r) {
  return JSON.stringify([
    r.arrival_date,
    r.commodity,
    r.variety || '',
    r.grade || '',
  ])
}
function gradeFilter(v, rows) {
  const options = [
    ...new Map(
      rows.map((r) => [
        gradeCode(r),
        [r.arrival_date, r.commodity, r.variety, r.grade]
          .filter(Boolean)
          .join(' · '),
      ]),
    ).entries(),
  ]
  if (!options.some(([k]) => k === v.grade)) v.grade = ''
  if (options.length < 2) return ''
  return (
    '<label>' +
    t('Compare matching dates and grades|समान तारीख और ग्रेड चुनें') +
    '<select id="matchGrade" onchange="viewPrices().grade=this.value;drawMarket()"><option value="">' +
    t('Show all reports|सभी रिपोर्ट देखें') +
    '</option>' +
    options
      .map(
        ([key, label]) =>
          '<option value="' +
          esc(key) +
          '" ' +
          (v.grade === key ? 'selected' : '') +
          '>' +
          esc(label) +
          '</option>',
      )
      .join('') +
    '</select></label>'
  )
}
