function clearPosition(farm) {
  for (const key of [
    'coords',
    'weather',
    'city',
    'positionSource',
    'lookupNote',
    'mapPoint',
  ])
    delete farm[key]
}
function locationPanel() {
  const selected = [f.city, f.district, f.state].filter(Boolean).join(', ')
  const point = f.positionSource && f.coords
  const label = selected || t('Where is your field?|आपका खेत कहाँ है?')
  return (
    '<div id="locationPanel">' +
    heading(
      'Field location|खेत का स्थान',
      `
    <strong>${esc(f.name)} · ${esc(label)}</strong>
    ${point ? '<p>' + esc(f.coords.lat + ', ' + f.coords.lon) + '</p>' : ''}
    ${!f.locationReviewed && selected ? '<p>' + t('Check this older saved location before using it.|पहले से सहेजे स्थान की जाँच करें।') + '</p>' : ''}
    <p>${t('Use your location only at the field. Your choice is saved with this farm. Approximate coordinates go to OpenStreetMap for place names. Weather uses Open-Meteo.|खेत पर हों तभी वर्तमान स्थान चुनें। स्थान खेत के साथ सहेजा जाएगा। नाम खोजने के लिए अनुमानित स्थान OpenStreetMap और मौसम के लिए स्थान Open-Meteo को भेजा जाएगा।')}</p>
    <button class="primary" onclick="openPicker()">${t('Choose field on map|नक्शे पर खेत चुनें')}</button>
    ${point ? '<a target="_blank" rel="noopener" href="' + googleURL(point.lat, point.lon) + '">Google Maps ↗</a>' : ''}
    <button onclick="locateFarm(this)">${t('Allow current location|वर्तमान लोकेशन की अनुमति दें')}</button>
    ${page === 1 ? '' : btn('Enter district manually|जिला खुद भरें', 'go(1)')}
    ${point ? btn('Use district instead|केवल जिला इस्तेमाल करें', 'districtOnly()') : ''}
    <p id="positionMessage" role="status">${esc(f.lookupNote || '')}</p>
    <small><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></small>`,
    ) +
    '</div>'
  )
}
function districtOnly() {
  clearPosition(f)
  render()
}
async function locateFarm(button) {
  const farm = f
  const msg = $('#positionMessage')
  if (!navigator.geolocation) {
    msg.textContent = t(
      'Location needs HTTPS or localhost. Enter your district manually.|HTTPS या localhost खोलें या जिला खुद भरें।',
    )
    return
  }
  button.disabled = true
  msg.textContent = t('Finding your position…|स्थान खोज रहे हैं…')
  try {
    const pos = await new Promise((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000,
      }),
    )
    const lat = +pos.coords.latitude.toFixed(5),
      lon = +pos.coords.longitude.toFixed(5)
    if (!(lat >= 6 && lat <= 38 && lon >= 67 && lon <= 98))
      throw Error('Select an Indian field manually.')
    let place = {}
    try {
      place = await api('place', { lat: +lat.toFixed(3), lon: +lon.toFixed(3) })
    } catch {}
    if (farm !== f || !button.isConnected) return
    const state =
      states.find((v) => v.toLowerCase() === place.state?.toLowerCase()) || ''
    const label = [place.city, place.district, state].filter(Boolean).join(', ')
    if (
      !confirm(
        t('Save this field location?|खेत का यह स्थान सहेजें?') +
          '\n' +
          label +
          '\n' +
          lat +
          ', ' +
          lon +
          ' (±' +
          Math.round(pos.coords.accuracy) +
          ' m)',
      )
    )
      return
    if (state !== farm.state || place.district !== farm.district) {
      delete farm.history
      delete farm.rules
    }
    clearPosition(farm)
    Object.assign(farm, {
      state,
      district: place.district || '',
      city: place.city || '',
      coords: { lat, lon },
      positionSource: 'gps',
      locationReviewed: true,
    })
    farm.lookupNote =
      state && farm.district
        ? t(
            'Verify the district before checking prices.|भाव देखने से पहले जिला जाँचें।',
          )
        : t(
            'Coordinates saved. Enter state and district for prices.|स्थान सहेजा। मंडी के लिए राज्य और जिला भरें।',
          )
    if (page === 10) render()
    else {
      go(5)
      weather()
    }
  } catch (err) {
    msg.textContent = t(
      'Location unavailable. Check browser permission or enter the field manually.|लोकेशन नहीं मिली। अनुमति जाँचें या खेत का जिला खुद भरें।',
    )
  } finally {
    button.disabled = false
  }
}
async function fieldPoint(farm) {
  if (farm.positionSource && farm.coords)
    return {
      latitude: +farm.coords.lat,
      longitude: +farm.coords.lon,
      name: farm.city || farm.district || 'Field',
    }
  if (!farm.district) throw Error('Choose the field location first.')
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search')
  url.search = new URLSearchParams({
    countryCode: 'IN',
    count: '80',
    name: farm.district,
    language: 'en',
  })
  const res = await fetch(url)
  if (!res.ok) throw Error('Place search failed. Retry.')
  const matches = ((await res.json()).results || []).filter(
    (v) =>
      v.country_code === 'IN' &&
      (!farm.state || v.admin1?.toLowerCase() === farm.state.toLowerCase()),
  )
  const loc =
    matches.find((v) => v.name.toLowerCase() === farm.district.toLowerCase()) ||
    matches[0]
  if (!loc)
    throw Error(
      t(
        'Check district spelling in English or use current location.|जिले की अंग्रेजी वर्तनी जाँचें या लोकेशन चुनें।',
      ),
    )
  return loc
}
async function fillSatellite(button) {
  const farm = f
  try {
    const loc = await fieldPoint(farm)
    if (farm !== f || !button.isConnected) return
    $('[name=lat]').value = loc.latitude
    $('[name=lon]').value = loc.longitude
    $('#tiles').textContent = loc.name
  } catch (err) {
    $('#tiles').textContent = err.message
  }
}
function tiles(e) {
  e.preventDefault()
  const { lat, lon, a, b } = fields(e)
  if (a > b) return alert(t('Check the date order.|तारीखों का क्रम जाँचें।'))
  f.mapPoint = { lat, lon }
  save()
  const x = ((+lon + 180) / 360) * 512
  const y =
    ((1 - Math.asinh(Math.tan((+lat * Math.PI) / 180)) / Math.PI) / 2) * 512
  const root = $('#tiles')
  root.replaceChildren()
  for (const date of [a, b]) {
    const box = document.createElement('section')
    root.append(box)
    loadTile(box, date, x, y)
  }
}
const tileInFlight = new Map()
async function getTile(day, x, y, source) {
  const url =
    '/api/tile?' +
    new URLSearchParams({ day, x: Math.floor(x), y: Math.floor(y), source })
  if (!tileInFlight.has(url)) {
    const pending = fetch(url, {signal: window.AbortSignal?.timeout?.(16000)})
      .then(async (res) => {
        if (res.status === 404) return null
        if (res.status === 429) throw Object.assign(Error('Busy'), {status: 429})
        if (!res.ok || !res.headers.get('content-type')?.startsWith('image/'))
          throw Error(
            t(
              'Satellite service unavailable. Try again later.|उपग्रह सेवा अभी उपलब्ध नहीं है। बाद में फिर कोशिश करें।',
            ),
          )
        return {
          day,
          blob: await res.blob(),
          label: ({noaa20:'NOAA-20 VIIRS',aqua:'Aqua MODIS',terra:'Terra MODIS',viirs:'Suomi NPP VIIRS'})[source],
        }
      })
      .finally(() => tileInFlight.delete(url))
    tileInFlight.set(url, pending)
  }
  return tileInFlight.get(url)
}
async function findTile(date, x, y, progress, older) {
  for (let offset = older ? 1 : 0; offset <= (older ? 7 : 0); offset++) {
    const day = new Date(Date.parse(date + 'T00:00:00Z') - offset * 86400000)
      .toISOString()
      .slice(0, 10)
    for (const source of older ? ['noaa20', 'aqua'] : ['noaa20', 'aqua', 'terra', 'viirs']) {
      progress(day)
      const hit = await getTile(day, x, y, source)
      if (hit) return hit
    }
  }
  return null
}
async function loadTile(box, date, x, y, older = false) {
  box.replaceChildren()
  const title = document.createElement('b')
  title.textContent = t('Requested|चुनी तारीख') + ' · ' + date
  const status = document.createElement('p')
  status.role = 'status'
  box.append(title, status)
  try {
    const result = await findTile(
      date,
      x,
      y,
      (day) => {
        if (!box.isConnected) throw Error('Cancelled')
        status.textContent = t('Checking|जाँच जारी') + ' ' + day
      },
      older,
    )
    if (!box.isConnected) return
    if (!result) {
      status.textContent = older
        ? t(
            'No NOAA-20 or Aqua image found in the previous seven days. Pick another date.|पिछले सात दिनों में तस्वीर नहीं मिली। दूसरी तारीख चुनें।',
          )
        : t(
            'No usable image for this date.|इस तारीख की तस्वीर उपलब्ध नहीं है।',
          )
      if (!older) {
        const earlier = document.createElement('button')
        earlier.textContent = t('Check previous 7 days|पिछले 7 दिन देखें')
        earlier.onclick = () => loadTile(box, date, x, y, true)
        box.append(earlier)
      }
      return
    }
    const frame = document.createElement('div')
    frame.className = 'tile'
    const img = new Image()
    img.alt = 'NASA ' + result.label + ' · ' + result.day
    const url = URL.createObjectURL(result.blob)
    try {
      img.src = url
      await img.decode()
    } finally {
      URL.revokeObjectURL(url)
    }
    const pin = document.createElement('i')
    pin.style.left = (x % 1) * 100 + '%'
    pin.style.top = (y % 1) * 100 + '%'
    frame.append(img, pin)
    box.append(frame)
    status.textContent =
      t('NASA image date|तस्वीर की तारीख') +
      ' · ' +
      result.day +
      ' · ' +
      result.label
  } catch (err) {
    status.textContent = err.status === 429
      ? t('Satellite request limit reached. Try later.|उपग्रह सेवा की सीमा पूरी हुई। बाद में कोशिश करें।')
      : t(
      'Could not load the image. Try later.|तस्वीर लोड नहीं हुई। बाद में प्रयास करें।',
    )
  }
  const retry = document.createElement('button')
  retry.textContent = t('Retry|फिर प्रयास करें')
  retry.onclick = () => loadTile(box, date, x, y)
  box.append(retry)
}
