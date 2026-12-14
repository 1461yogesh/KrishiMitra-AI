// Generate a private, offline PDF using the browser's own Indic font shaping.
function reportPanel() {
  return heading(
    'Farm report|खेत की रिपोर्ट',
    '<div class="kmhead"><div><b>' +
      esc(f.name) +
      ' · ' +
      esc(t(crops[f.crop][0])) +
      '</b><p>' +
      t(
        'Saved base plan, cost breakdown, a 25% downside scenario and diary totals. Created on this device without chat or GPS details.|योजना, खर्च, संभावित नतीजे और डायरी का कुल। चैट और जीपीएस के बिना इसी डिवाइस पर बनेगी।',
      ) +
      '</p></div>' +
      btn('Download PDF|PDF डाउनलोड करें', 'farmPdf(this)', 'primary') +
      '</div>',
  )
}
function reportRows() {
  const a = calc(f.crop),
    v = plan(f.crop),
    m = measureField(f.boundary)
  const rows = []
  const section = (k) => rows.push([t(k), '', true])
  const add = (k, x) => rows.push([t(k), String(x)])
  section('01   Field & crop|01   खेत और फसल')
  add('District|जिला', [f.district, f.state].filter(Boolean).join(', ') || '—')
  add('Planned area|योजना का क्षेत्रफल', f.area + ' ' + t('acres|एकड़'))
  if (m)
    add(
      'Map estimate|नक्शे से अनुमान',
      m.acres.toFixed(3) + ' ' + t('acres|एकड़'),
    )
  add(
    'Crop · sowing month|फसल · बुवाई का महीना',
    t(crops[f.crop][0]) + ' · ' + month(f.month),
  )
  add(
    'Inputs|आंकड़े',
    f.plans[f.crop]
      ? t('Saved plan · verify inputs|सहेजी योजना · आंकड़े जाँचें')
      : t('Illustrative example|उदाहरण'),
  )
  section('02   Whole-field cost plan|02   पूरे खेत का अनुमानित खर्च')
  costs.forEach((k, i) => add(k, money(v.c[i] * f.area)))
  add('Total cost|कुल खर्च', money(a.cost))
  add('Budget after costs|खर्च के बाद बचा बजट', money(f.budget - a.cost))
  section('03   Sale estimate|03   बिक्री का अनुमान')
  add(
    'Production × price|उत्पादन × भाव',
    Number(a.q.toFixed(3)) + ' q × ' + money(a.price) + '/q',
  )
  add('Gross revenue|कुल बिक्री', money(a.gross))
  add('Net profit / loss|शुद्ध लाभ या हानि', money(a.net))
  add(
    'Break-even price|लागत निकालने का भाव',
    a.q > 0 ? money(Math.ceil((a.cost / a.q) * 100) / 100) + '/q' : '—',
  )
  add(
    'Net if yield and price each fall 25%|उपज और भाव दोनों 25% घटने पर शुद्ध राशि',
    money(calc(f.crop, -25, -25).net),
  )
  section('04   Diary · all dates|04   डायरी · सभी तारीखें')
  add(
    'Recorded costs · separate from plan|दर्ज खर्च · योजना से अलग',
    money(f.entries.reduce((n, e) => n + Number(e.amount), 0)),
  )
  const tasks = f.entries.filter((x) => !x.done && !x.amount)
  add('Open tasks|बाकी काम', tasks.length)
  for (const e of tasks.slice(0, 6)) rows.push([taskTitle(e), e.date])
  return rows
}
function pdfBytes(pages) {
  const encoder = new TextEncoder(),
    parts = [],
    offsets = [0]
  let pos = 0
  const push = (x) => {
    const b = typeof x === 'string' ? encoder.encode(x) : x
    parts.push(b)
    pos += b.length
  }
  const obj = (id, s) => {
    offsets[id] = pos
    push(id + ' 0 obj\n' + s + '\nendobj\n')
  }
  push('%PDF-1.4\n')
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  obj(
    2,
    '<< /Type /Pages /Count ' +
      pages.length +
      ' /Kids [' +
      pages.map((_, i) => 3 + 3 * i + ' 0 R').join(' ') +
      '] >>',
  )
  pages.forEach((data, i) => {
    const id = 3 + 3 * i,
      ops = 'q 595 0 0 842 0 0 cm /PageImage Do Q\n'
    obj(
      id,
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /PageImage ' +
        (id + 2) +
        ' 0 R >> >> /Contents ' +
        (id + 1) +
        ' 0 R >>',
    )
    obj(
      id + 1,
      '<< /Length ' + ops.length + ' >>\nstream\n' + ops + 'endstream',
    )
    offsets[id + 2] = pos
    push(
      id +
        2 +
        ' 0 obj\n<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
        data.length +
        ' >>\nstream\n',
    )
    push(data)
    push('\nendstream\nendobj\n')
  })
  const start = pos
  push('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n')
  for (const n of offsets.slice(1))
    push(String(n).padStart(10, '0') + ' 00000 n \n')
  push(
    'trailer\n<< /Root 1 0 R /Size ' +
      offsets.length +
      ' >>\nstartxref\n' +
      start +
      '\n%%EOF\n',
  )
  return new Blob(parts, { type: 'application/pdf' })
}
async function farmPdf(button) {
  button.disabled = true
  const owner = f
  try {
    await document.fonts.ready
    if (owner !== f || !button.isConnected) return
    if (page === 3) {
      const a = plan(f.crop)
      const form = $('form[onsubmit="updatePlan(event)"]')
      if (
        form &&
        [a.y, a.p, ...a.c].some((x, i) => form.elements[i].valueAsNumber !== x)
      ) {
        alert(
          t(
            'Save the edited plan before exporting.|रिपोर्ट से पहले बदली योजना सहेजें।',
          ),
        )
        return
      }
    }
    const c = document.createElement('canvas')
    c.width = 1190
    c.height = 1684
    const g = c.getContext('2d'),
      pages = []
    const text = (
      v,
      x,
      y,
      size = 23,
      color = '#193b31',
      bold = false,
      align = 'left',
      width = 1000,
    ) => {
      g.fillStyle = color
      g.font = (bold ? 'bold ' : '') + size + 'px Arial, sans-serif'
      g.textAlign = align
      g.fillText(v, x, y, width)
    }
    let y = 0
    function start() {
      g.fillStyle = 'white'
      g.fillRect(0, 0, 1190, 1684)
      g.fillStyle = '#104b36'
      g.fillRect(0, 0, 1190, 182)
      text('KRISHIMITRA   /   FARM REPORT', 65, 62, 22, '#bdf1c9', true)
      text(today() + '   ·   IST', 1125, 62, 22, 'white', false, 'right')
      text(f.name, 65, 134, 42, 'white', true)
      y = 212
    }
    function finish() {
      text(
        t(
          'Planning estimates only. Verify prices and inputs locally.|केवल अनुमान। भाव और आंकड़े स्थानीय स्तर पर जाँचें।',
        ),
        65,
        1620,
        20,
        '#476b60',
      )
      text(
        'V2.0    /    ' + (pages.length + 1),
        1125,
        1620,
        20,
        '#476b60',
        true,
        'right',
      )
      pages.push(
        Uint8Array.from(
          atob(c.toDataURL('image/jpeg', 0.95).split(',')[1]),
          (x) => x.charCodeAt(0),
        ),
      )
    }
    start()
    const rows = reportRows()
    for (const [k, v, heading] of rows) {
      if (y + (heading ? 115 : 38) > 1565) {
        finish()
        start()
      }
      if (heading) {
        y += 12
        g.fillStyle = '#e1f3e7'
        g.fillRect(64, y, 1062, 52)
        text(k, 82, y + 35, 25, '#126747', true)
        y += 60
      } else {
        y += 36
        text(k, 83, y, 22, '#27483e', false, 'left', 605)
        text(v, 1104, y, 23, '#104b36', true, 'right', 405)
        g.fillStyle = '#e5eee7'
        g.fillRect(80, y + 8, 1020, 1)
      }
    }
    finish()
    const link = document.createElement('a')
    link.href = URL.createObjectURL(pdfBytes(pages))
    link.download =
      'KrishiMitra-' +
      f.name.replace(/[^a-zA-Z0-9_-]/g, '_') +
      '-' +
      today() +
      '.pdf'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  } catch {
    alert(
      t(
        'PDF unavailable. Try printing from Profit & loss.|PDF नहीं बनी। लाभ और हानि से प्रिंट करें।',
      ),
    )
  } finally {
    button.disabled = false
  }
}
