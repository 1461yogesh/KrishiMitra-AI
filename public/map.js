// The draft belongs to one farm. Only the Save button commits coordinates.
let picker = null
const clamp = (n, min, max) => Math.max(min, Math.min(n, max))
function project(lat, lon, z) {
  const size = 256 * 2 ** z
  return [
    ((lon + 180) * size) / 360,
    ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * size) / 2,
  ]
}
function unproject(x, y, z) {
  const size = 256 * 2 ** z
  return {
    lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) * 180) / Math.PI,
    lon: (x / size) * 360 - 180,
  }
}
function validPoint(lat, lon) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= 6 &&
    lat <= 38 &&
    lon >= 67 &&
    lon <= 98
  )
}
function googleURL(lat, lon) {
  return (
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(lat + ',' + lon)
  )
}
function openPicker(market = null, boundary = false) {
  const saved = f.positionSource && f.coords
  const prior = market?.prior || saved || f.weather || f.coords
  const dialog = document.createElement('dialog')
  dialog.className = 'picker'
  dialog.setAttribute('aria-labelledby', 'mapTitle')
  dialog.innerHTML = `<h2 id="mapTitle">${esc(f.name)} · ${t('Field pin|खेत का पिन')}</h2>
  <p>${t('Drag the map, zoom in and tap your field. You can also paste latitude and longitude from Google Maps.|नक्शा खिसकाएं, ज़ूम करें और खेत पर टैप करें। Google Maps से अक्षांश और देशांतर भी भर सकते हैं।')}</p>
  <div class="row"><button id="nearMe">${t('Find me|मेरी लोकेशन')}</button><button id="nearDistrict">${t('Find district|जिला खोजें')}</button></div>
  ${cfg.mapsBrowserKey ? '<button id="toggleGoogle">Google Maps</button><div hidden id="googleCanvas" style="height:320px"></div>' : ''}
  <div id="fieldMap"  tabindex="0" aria-label="Map. Arrow keys move, Enter places a pin at the centre.">
    <div id="mapTiles"></div><span id="cross">+</span><span id="marker" hidden>●</span>
    <div class="zoom"><button aria-label="Zoom in" id="plus">+</button><button aria-label="Zoom out" id="minus">−</button></div>
    <a class="credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>
  </div>
  <div class="row"><button id="centrePin">${t('Pin centre|बीच में पिन लगाएं')}</button><a id="googlePin" target="_blank" rel="noopener">Google Maps ↗</a></div>
  <div class="fields">${field('pinLat', 'Latitude|अक्षांश', '', 'number', 'step="any" min="6" max="38"')}${field('pinLon', 'Longitude|देशांतर', '', 'number', 'step="any" min="67" max="98"')}</div>
  <p id="mapNote" role="status"></p>
  <small>${t('Map tiles show the viewed area to OpenStreetMap. Saving stores the point with this farm and looks up its district using rounded coordinates.|नक्शे का क्षेत्र OpenStreetMap को दिखता है। सेव करने पर खेत का पिन सहेजा जाएगा और अनुमानित स्थान से जिला खोजा जाएगा।')}</small>
  <div class="row"><button id="commitPin" class="primary" disabled>${t('Save field pin|खेत का पिन सहेजें')}</button><button id="cancelPin">${t('Cancel|रद्द करें')}</button></div>`
  document.body.append(dialog)
  if (market) {
    $('#mapTitle').textContent = market.name
    dialog.querySelector('p').textContent = t(
      'Place the pin at the market and save. Your field pin stays unchanged.|मंडी के स्थान पर पिन लगाकर सहेजें। खेत का पिन सुरक्षित रहेगा।',
    )
    $('#commitPin').textContent = t('Save market pin|मंडी का पिन सहेजें')
    dialog.querySelector('small').textContent = t(
      'Map tiles show the viewed area to the map provider.|नक्शा सेवा को चुने क्षेत्र की जानकारी मिलेगी।',
    )
  }
  dialog.showModal()
  const p = (picker = {
    dialog,
    market,
    boundary,
    farm: f,
    z: prior ? 15 : 4,
    lat: +prior?.lat || 22.6,
    lon: +prior?.lon || 79,
    point: null,
  })
  dialog.onclose = () => {
    if (picker === p) picker = null
    dialog.remove()
  }
  $('#cancelPin').onclick = () => dialog.close()
  const map = $('#fieldMap')
  if (cfg.mapsBrowserKey)
    $('#toggleGoogle').onclick = () => {
      if (map.hidden) {
        $('#googleCanvas').hidden = true
        $('#centrePin').hidden = false
        map.hidden = false
        $('#toggleGoogle').textContent = 'Google Maps'
        drawMap()
      } else openGooglePicker(p)
    }
  function centre() {
    return { lat: p.lat, lon: p.lon }
  }
  function move(v) {
    p.lat = clamp(v.lat, 5, 39)
    p.lon = clamp(v.lon, 66, 99)
    if (p.google) {
      p.google.setCenter({ lat: p.lat, lng: p.lon })
      p.google.setZoom(p.z)
    }
    drawMap()
  }
  function zoom(delta) {
    p.z = clamp(p.z + delta, 4, 19)
    drawMap()
  }
  $('#plus').onclick = () => zoom(1)
  $('#minus').onclick = () => zoom(-1)
  $('#centrePin').onclick = () => choosePin(centre())
  map.onwheel = (e) => {
    e.preventDefault()
    zoom(e.deltaY < 0 ? 1 : -1)
  }
  map.onkeydown = (e) => {
    const offset = {
      ArrowLeft: [-55, 0],
      ArrowRight: [55, 0],
      ArrowUp: [0, -55],
      ArrowDown: [0, 55],
    }[e.key]
    if (e.target !== map) return
    if (e.key === 'Enter') {
      e.preventDefault()
      choosePin(centre())
    }
    if (offset) {
      e.preventDefault()
      const [x, y] = project(p.lat, p.lon, p.z)
      move(unproject(x + offset[0], y + offset[1], p.z))
    }
  }
  let drag
  map.onpointerdown = (e) => {
    if (!e.isPrimary || e.target.closest('button,a')) return
    map.setPointerCapture(e.pointerId)
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      start: project(p.lat, p.lon, p.z),
      moved: false,
    }
  }
  map.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) > 5) drag.moved = true
    if (drag.moved) move(unproject(drag.start[0] - dx, drag.start[1] - dy, p.z))
  }
  map.onpointercancel = () => {
    drag = null
  }
  map.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    const r = map.getBoundingClientRect()
    if (!drag.moved)
      choosePin(
        unproject(
          drag.start[0] + e.clientX - r.left - r.width / 2,
          drag.start[1] + e.clientY - r.top - r.height / 2,
          p.z,
        ),
      )
    drag = null
  }
  for (const el of dialog.querySelectorAll('input'))
    el.oninput = () => {
      const lat = $('[name=pinLat]').valueAsNumber,
        lon = $('[name=pinLon]').valueAsNumber
      if (validPoint(lat, lon)) {
        p.z = Math.max(16, p.z)
        choosePin({ lat, lon }, false)
        move({ lat, lon })
      } else {
        p.point = null
        $('#commitPin').disabled = true
        drawMap()
      }
    }
  $('#nearMe').onclick = () => {
    if (!navigator.geolocation)
      return mapNote(p, 'Use HTTPS or localhost, or place a pin manually.')
    mapNote(p, '…')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (picker !== p || p.busy) return
        const v = { lat: pos.coords.latitude, lon: pos.coords.longitude }
        p.z = 17
        move(v)
        if (p.boundary) return
        choosePin(v)
        mapNote(
          p,
          'GPS ±' +
            Math.round(pos.coords.accuracy) +
            ' m · ' +
            t('Adjust the pin before saving.|सेव करने से पहले पिन जाँचें।'),
        )
      },
      () =>
        mapNote(
          p,
          t(
            'Location unavailable. Tap the map manually.|लोकेशन नहीं मिली। नक्शे पर पिन लगाएं।',
          ),
        ),
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }
  $('#nearDistrict').onclick = async () => {
    const state = $('[name=state]')?.value || f.state
    const district =
      $('[name=district]')?.value ||
      f.district ||
      prompt(t('District or town in English|जिले या शहर का अंग्रेजी नाम'))
    if (!district) return
    try {
      const loc = await fieldPoint({ district, state })
      if (picker !== p) return
      p.z = 12
      move({ lat: loc.latitude, lon: loc.longitude })
      mapNote(
        p,
        loc.name +
          ' · ' +
          t('Tap your field to place the pin.|खेत पर टैप करके पिन लगाएं।'),
      )
    } catch (err) {
      mapNote(p, err.message)
    }
  }
  $('#commitPin').onclick = savePin
  const initial = market ? market.prior : saved
  if (boundary) outlineEditor(p)
  else if (initial) choosePin({ lat: +initial.lat, lon: +initial.lon })
  drawMap()
}
function mapNote(p, msg) {
  if (p && picker === p) $('#mapNote').textContent = msg
}
function choosePin(v, write = true) {
  const p = picker
  if (!validPoint(v.lat, v.lon))
    return mapNote(p, t('Select a field in India.|भारत में खेत चुनें।'))
  if (p.boundary) {
    if (p.vertices.length >= 100)
      return mapNote(p, t('Limit 100 corners.|अधिकतम 100 कोने।'))
    p.vertices.push({ lat: +v.lat.toFixed(7), lon: +v.lon.toFixed(7) })
    drawMap()
    return
  }
  p.point = { lat: +v.lat.toFixed(6), lon: +v.lon.toFixed(6) }
  if (write) {
    $('[name=pinLat]').value = p.point.lat
    $('[name=pinLon]').value = p.point.lon
  }
  $('#commitPin').disabled = !!p.busy
  mapNote(p, t('Save to keep this pin.|पिन रखने के लिए सहेजें।'))
  drawMap()
}
function drawMap() {
  const p = picker
  if (!p) return
  const map = $('#fieldMap'),
    layer = $('#mapTiles'),
    pin = $('#marker')
  const [x, y] = project(p.lat, p.lon, p.z)
  const left = x - map.clientWidth / 2,
    top = y - map.clientHeight / 2
  const used = new Set()
  for (
    let i = Math.floor(left / 256);
    i <= Math.floor((left + map.clientWidth) / 256);
    i++
  )
    for (
      let j = Math.floor(top / 256);
      j <= Math.floor((top + map.clientHeight) / 256);
      j++
    ) {
      const id = 'tile-' + p.z + '-' + i + '-' + j
      used.add(id)
      let img = document.getElementById(id)
      if (!img) {
        img = new Image()
        img.id = id
        img.alt = ''
        img.draggable = false
        img.referrerPolicy = 'strict-origin-when-cross-origin'
        img.onerror = () => {
          if (
            img.isConnected &&
            p.boundary &&
            !p.dialog.querySelector('.mapUnavailable')
          ) {
            const note = document.createElement('p')
            note.className = 'mapUnavailable'
            note.textContent = t(
              'Some map tiles are unavailable. Check the outline against landmarks before using its area.|नक्शे का कुछ हिस्सा नहीं मिला। क्षेत्रफल लगाने से पहले सीमा जाँचें।',
            )
            map.after(note)
          }
          if (img.isConnected && !p.boundary)
            mapNote(
              p,
              t(
                'Map image unavailable. Check internet or enter coordinates.|नक्शा नहीं खुला। इंटरनेट जाँचें या निर्देशांक भरें।',
              ),
            )
        }
        img.src =
          'https://tile.openstreetmap.org/' + p.z + '/' + i + '/' + j + '.png'
        layer.append(img)
      }
      img.style.left = i * 256 - left + 'px'
      img.style.top = j * 256 - top + 'px'
    }
  for (const img of [...layer.children]) if (!used.has(img.id)) img.remove()
  if (p.boundary) {
    plotOutline(p, left, top)
    return
  }
  syncGoogle(p)
  pin.hidden = !p.point
  const v = p.point || p
  $('#googlePin').href = googleURL(v.lat, v.lon)
  if (p.point) {
    const [a, b] = project(v.lat, v.lon, p.z)
    pin.style.left = a - left + 'px'
    pin.style.top = b - top + 'px'
  }
}
window.addEventListener('resize', drawMap)
async function savePin() {
  const p = picker
  if (!p?.point || p.busy) return
  p.busy = true
  const coords = { ...p.point }
  if (p.market) {
    if (f !== p.farm) return
    p.market.commit(coords)
    p.dialog.close()
    return
  }
  $('#commitPin').disabled = true
  mapNote(p, t('Saving the selected point…|चुना पिन सहेज रहे हैं…'))
  let place = {}
  try {
    place = await api('place', {
      lat: +coords.lat.toFixed(3),
      lon: +coords.lon.toFixed(3),
    })
  } catch {}
  if (picker !== p || !p.dialog.open || f !== p.farm) return
  if (coords.lat !== p.point?.lat || coords.lon !== p.point?.lon) {
    p.busy = false
    $('#commitPin').disabled = !p.point
    return mapNote(p, t('Pin moved. Save again.|पिन बदल गया। फिर सहेजें।'))
  }
  const state =
    states.find((v) => v.toLowerCase() === place.state?.toLowerCase()) || ''
  const form = document.querySelector('form[onsubmit="editFarm(event)"]')
  const district = place.district || ''
  if (state && district && (state !== f.state || district !== f.district)) {
    if (
      !f.district ||
      confirm(
        t('Update the farm district?|खेत का जिला बदलें?') +
          ' ' +
          district +
          ', ' +
          state,
      )
    ) {
      if (form) {
        form.elements.state.value = state
        form.elements.district.value = district
      }
      delete f.history
      delete f.rules
      f.state = state
      f.district = district
    }
  }
  clearPosition(f)
  Object.assign(f, {
    coords,
    positionSource: 'pin',
    locationReviewed: true,
    city: place.city || '',
    lookupNote: t(
      'Pin saved. Check the district for mandi prices.|पिन सहेजा। मंडी भाव के लिए जिला जाँचें।',
    ),
  })
  p.dialog.close()
  save()
  if (form) {
    $('#locationPanel').outerHTML = locationPanel()
    $('#positionMessage').textContent +=
      ' ' +
      t(
        'Save any other edits with the farm form below.|अन्य बदलाव नीचे वाले फॉर्म से सहेजें।',
      )
  } else render()
}

// Optional operator-enabled Google picker. No Google script loads in the default setup.
let googleLoader
async function openGooglePicker(p) {
  if (!cfg.mapsBrowserKey || picker !== p) return
  try {
    if (!googleLoader)
      googleLoader = new Promise((resolve, reject) => {
        window.kmMapsReady = resolve
        window.gm_authFailure = () =>
          mapNote(picker, 'Google Maps access denied. Use the standard map.')
        const script = document.createElement('script')
        script.src =
          'https://maps.googleapis.com/maps/api/js?loading=async&callback=kmMapsReady&key=' +
          encodeURIComponent(cfg.mapsBrowserKey)
        script.referrerPolicy = 'strict-origin-when-cross-origin'
        script.onerror = reject
        document.head.append(script)
      })
    await googleLoader
    if (picker !== p) return
    const host = $('#googleCanvas')
    host.hidden = false
    $('#fieldMap').hidden = true
    $('#centrePin').hidden = true
    $('#toggleGoogle').textContent = 'OpenStreetMap'
    if (!p.google) {
      p.google = new google.maps.Map(host, {
        center: { lat: p.lat, lng: p.lon },
        zoom: p.z,
        mapTypeId: 'hybrid',
        streetViewControl: false,
        fullscreenControl: false,
      })
      p.google.addListener('click', (ev) =>
        choosePin({ lat: ev.latLng.lat(), lon: ev.latLng.lng() }),
      )
      p.dot = new google.maps.Circle({
        map: p.google,
        radius: 6,
        strokeColor: '#ffffff',
        fillColor: '#cf2828',
        fillOpacity: 1,
        clickable: false,
        visible: false,
      })
    }
    syncGoogle(p)
  } catch {
    mapNote(p, 'Google Maps unavailable. Use the standard map.')
  }
}
function syncGoogle(p) {
  if (!p.google || $('#googleCanvas').hidden) return
  const v = p.point
  p.dot.setVisible(!!v)
  if (v) p.dot.setCenter({ lat: v.lat, lng: v.lon })
}
