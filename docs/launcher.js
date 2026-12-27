const expected = '38a5b577f734abae6493e53799e2a89572eccad821c270f0e9636144b8b4c428'

const frame = document.querySelector('iframe')
const message = document.querySelector('#status')
const dialog = document.querySelector('dialog')
document.querySelector('.scan').onclick = () => dialog.showModal()
dialog.onclick = e => { if (e.target === dialog) dialog.close() }
dialog.onclose = () => frame.focus()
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

async function loadText(file) {
  const response = await fetch(file)
  if (!response.ok) throw new Error(file + ' unavailable')
  return response.text()
}

async function openGame() {
  // Only a direct visit without a scan needs a fallback copy.
  const payload = location.hash.slice(1) || await loadText('payload.txt').catch(() => localStorage.getItem('qrazy-drop'))
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload))
  const actual = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('')
  if (actual !== expected) {
    message.textContent = 'Incomplete or unrecognized game. Scan the full QR code again.'
    return
  }
  try { localStorage.setItem('qrazy-drop', payload) } catch { /* Storage is optional. */ }
  const binary = atob(payload.replaceAll('-', '+').replaceAll('_', '/'))
  const data = Uint8Array.from(binary, c => c.charCodeAt(0))
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  const html = await new Response(stream).text()
  const skin = await loadText('cabinet.css')
  frame.onload = () => {
    message.hidden = true
    frame.hidden = false
    frame.focus()
  }
  frame.srcdoc = html + '<style>' + skin + '</style>'
}

window.onhashchange = () => location.reload()
openGame().catch(error => {
  console.error(error)
  message.textContent = 'Could not open the game. Try again online in an up-to-date browser.'
})
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(console.warn)
}
