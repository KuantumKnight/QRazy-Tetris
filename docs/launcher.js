const expected = '38a5b577f734abae6493e53799e2a89572eccad821c270f0e9636144b8b4c428'
const expectedOffline = '381e4845a8027ff6b43c7f7c864af9606f8fad8eefd26f6ca6029a91a4154a34'
// Printed offline codes from before the rename contain the original title.
const previousOffline = 'dc0959e8d01f38034fd1192dafe64c7093c01d5bbeed33821137c5f4e8d25a79'

const $ = selector => document.querySelector(selector)
const frame = $('iframe')
const message = $('#status')
const dialog = $('dialog')
$('.scan').onclick = $('.preview').onclick = () => dialog.showModal()
dialog.onclick = e => { if (e.target === dialog) dialog.close() }
dialog.onclose = () => { if (!frame.hidden) frame.focus() }
const modes = dialog.querySelectorAll('[aria-pressed]')
const hint = dialog.querySelector('p')
const offlineHint = hint.textContent
modes.forEach((button, index) => {
  button.onclick = () => {
    modes.forEach(mode => mode.setAttribute('aria-pressed', mode === button))
    dialog.querySelector('img').src = index ? 'qr.png' : 'offline.png'
    hint.textContent = index ? 'Scan with your camera and tap the link. The first visit needs internet.' : offlineHint
  }
})

const video = $('video')
const progress = $('#process')
const steps = progress.querySelectorAll('li button')
const descriptions = [
  'The black and white squares encode a line of text containing the game.',
  'The SHA-256 fingerprint matches a known QRazy Tetris build.',
  'Base64 turns the compressed bytes into text. Here are the original gzip bytes in hexadecimal.',
  'The browser unzipped the game. This HTML contains the board, controls and scoring.'
]
const preview = $('pre')
const play = $('#play')
let cameraSession = 0
let timer

function stopCamera() {
  cameraSession++
  clearTimeout(timer)
  video.srcObject?.getTracks().forEach(track => track.stop())
  video.srcObject = null
}

function show(id) {
  $('main').classList.toggle('unpacking', id === 'process')
  for (const panel of ['sample','capture','process']) {
    $('#' + panel).hidden = id !== panel
  }
  $('#upload').disabled = $('#camera').disabled = id !== 'sample'
  message.hidden = true
}

function reset(error) {
  stopCamera()
  show('sample')
  play.onclick = null
  if (error) {
    message.textContent = error
    message.hidden = false
    message.scrollIntoView({block:'nearest'})
  }
}

function begin() {
  stopCamera()
  show('process')
  $('#phase').textContent = 'Reading QR'
  $('#reset').disabled = play.disabled = true
  for (const step of steps) {
    step.querySelector('span').textContent = ''
    step.disabled = true
    step.removeAttribute('aria-pressed')
  }
  $('#detail').textContent = 'Reading the code on your device…'
  preview.textContent = 'Looking for the QR pattern…'
  progress.scrollIntoView({block:'nearest'})
}

function step(index, result, text) {
  const current = steps[index]
  current.querySelector('span').textContent = result
  current.onclick = () => {
    for (const item of steps) item.setAttribute('aria-pressed', item === current)
    $('#detail').textContent = descriptions[index]
    preview.textContent = text
    preview.scrollTop = 0
  }
  current.disabled = false
  current.onclick()
  $('#phase').textContent = index === 3 ? 'Game ready' : 'Unpacking…'
  // Leave each real intermediate result on screen long enough to see it.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && index < 3) {
    return new Promise(resolve => setTimeout(resolve, 650))
  }
}

const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2,'0')).join('')
const byteCount = n => n.toLocaleString('en-US') + ' B'
const unrecognized = 'Incomplete or unrecognized game. Use a QRazy Tetris code.'

const webPrefix = 'https://kuantumknight.github.io/QRazy-Tetris/#'
async function unpack(raw) {
  const offline = raw.startsWith('data:text/html,')
  if (!offline && !raw.startsWith(webPrefix)) return reset(unrecognized)
  const input = offline ? raw : raw.slice(webPrefix.length)
  await step(0, byteCount(raw.length), raw)
  // Verify the entire offline document before extracting its data. Never run scanned scripts.
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  const digest = hex(new Uint8Array(hash))
  const verified = offline ? [expectedOffline, previousOffline].includes(digest) : digest === expected
  if (!verified) return reset(unrecognized)
  await step(1, 'SHA-256 match', digest)
  const encoded = offline ? decodeURIComponent(input).match(/atob\('([^']+)'\)/)[1]
                          : input.replaceAll('-', '+').replaceAll('_', '/')
  const data = Uint8Array.from(atob(encoded), c => c.charCodeAt(0))
  await step(2, byteCount(data.length), hex(data).match(/../g).join(' '))
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  const html = await new Response(stream).text()
  const skin = await fetch('cabinet.css')
  if (!skin.ok) throw new Error('Game styles unavailable')
  const doc = html + '<style>' + await skin.text() + '</style>'
  await step(3, byteCount(new TextEncoder().encode(html).length), html)

  play.onclick = () => {
    play.disabled = true
    frame.onload = () => {
      $('main').classList.remove('home','unpacking')
      frame.hidden = false
      frame.focus()
      window.scrollTo(0,0)
    }
    frame.srcdoc = doc + '<script>go.click()</script>'
  }
  $('#reset').disabled = play.disabled = false
  play.focus({preventScroll:true})
}

const canvas = document.createElement('canvas')
const ctx = canvas.getContext('2d', {willReadFrequently:true})
function decode(source) {
  const live = source === video
  const w = live ? source.videoWidth : source.naturalWidth
  const h = live ? source.videoHeight : source.naturalHeight
  if (!w || !h) return null
  const side = Math.min(w,h)
  const scale = live ? Math.min(1,1080/side) : Math.min(1800/Math.max(w,h), side < 370 ? 4 : 1)
  canvas.width = Math.round((live ? side : w)*scale)
  canvas.height = Math.round((live ? side : h)*scale)
  if (live) ctx.drawImage(source,(w-side)/2,(h-side)/2,side,side,0,0,canvas.width,canvas.height)
  else ctx.drawImage(source,0,0,canvas.width,canvas.height)
  const pixels = ctx.getImageData(0,0,canvas.width,canvas.height)
  return jsQR(pixels.data, pixels.width, pixels.height, {inversionAttempts:'dontInvert'})?.data
}

const failed = 'Could not unpack the game. Try again in an up-to-date browser.'
async function readImage(file) {
  begin()
  const image = new Image()
  const url = file ? URL.createObjectURL(file) : 'offline.png'
  try {
    image.src = url
    await image.decode()
    const raw = decode(image)
    if (!raw) return reset('No readable QR found. Try a sharper image with all four edges visible.')
    await unpack(raw).catch(() => reset(failed))
  } catch {
    reset('Could not read this image. Try a PNG or JPEG.')
  } finally {
    if (file) URL.revokeObjectURL(url)
  }
}

async function scanCamera() {
  show('capture')
  $('#capture').scrollIntoView({block:'nearest'})
  const session = ++cameraSession
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {facingMode:{ideal:'environment'}, width:{ideal:1920}, height:{ideal:1080}}, audio:false
    })
    if (session !== cameraSession) return stream.getTracks().forEach(track => track.stop())
    video.srcObject = stream
    stream.getVideoTracks()[0].onended = () => {
      if (session === cameraSession) reset('Camera disconnected. Try again or upload an image.')
    }
    await video.play()
    function scan() {
      if (session !== cameraSession) return
      let raw
      try {
        raw = video.readyState >= 2 && decode(video)
      } catch {
        return reset('Could not read the camera. Try uploading an image.')
      }
      if (!raw) {
        timer = setTimeout(scan,180)
        return
      }
      begin()
      unpack(raw).catch(() => reset(failed))
    }
    scan()
  } catch {
    if (session === cameraSession) reset('Camera unavailable. Allow camera access or upload a QR image.')
  }
}

$('#upload').onclick = () => $('#file').click()
$('#file').onchange = e => {
  const file = e.target.files[0]
  if (file) readImage(file)
  e.target.value = ''
}
$('#demo').onclick = () => readImage()
$('#camera').onclick = scanCamera
$('#cancel').onclick = $('#reset').onclick = () => reset()
function cancelCamera() {
  if (!$('#capture').hidden) reset()
}
window.onpagehide = cancelCamera
document.onvisibilitychange = () => { if (document.hidden) cancelCamera() }
window.onhashchange = () => location.reload()
if (location.hash) {
  begin()
  unpack(webPrefix + location.hash.slice(1)).catch(() => reset(failed))
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn)
