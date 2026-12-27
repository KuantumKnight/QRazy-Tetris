import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { chromium, webkit } from 'playwright-core'

const home = process.env.SITE_URL || 'http://127.0.0.1:8765/'
const fragment = readFileSync('docs/payload.txt','utf8')
const url = home + '#' + fragment

// Pause first so the iframe cancels its real timer before the test clock takes over.
async function freezeGravity(page,game) {
  await game.locator('#hold').tap()
  const go = game.locator('#go')
  assert.equal(await go.textContent(),'Resume')
  const start = Date.now()
  await page.clock.install({time:start})
  await page.clock.pauseAt(start+5000)
  await go.tap()
}

async function expectCyan(page,x,y) {
  const gameFrame = page.frame({url:'about:srcdoc'})
  await gameFrame.waitForFunction(([x,y]) => {
    const ctx = document.querySelector('canvas').getContext('2d')
    const [r,g,b] = ctx.getImageData(x*32+16,y*32+16,1,1).data
    return r === 54 && g === 227 && b === 238
  }, [x,y], {timeout:2000})
}
const offlineUrl = execFileSync('python', ['-c', `
from PIL import Image
import zxingcpp
print(zxingcpp.read_barcode(Image.open("docs/offline.png").convert("L")).text)
`], {encoding:'utf8'}).trim()

for (const engine of [chromium, webkit]) {
  test(engine.name() + ' — upload, inspect, play and reject unreadable images', async t => {
    const browser = await engine.launch(engine === chromium ? {channel:'chrome'} : {})
    t.after(() => browser.close())
    const page = await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(10000)
    await page.goto(home)
    assert.match(await page.title(), /^QRazy Tetris /)
    await page.getByRole('heading', {name:'QRazy Tetris', exact:true}).waitFor()
    const file = page.locator('#file')
    await file.setInputFiles('docs/block.svg')
    await page.getByText(/No readable QR/).waitFor()
    await file.setInputFiles('docs/qr.svg')
    await page.getByText('Game ready').waitFor()
    assert.match(await page.locator('pre').textContent(),/^<!doctype html>/)
    await page.locator('#reset').tap()
    await file.setInputFiles('docs/offline.png')
    await page.getByText('Game ready').waitFor()
    await page.getByText('Read QR').tap()
    assert.equal(await page.locator('pre').textContent(),offlineUrl)
    await page.getByText('Decode Base64').tap()
    assert.match(await page.locator('pre').textContent(),/^1f 8b/)
    await page.locator('#play').tap()
    const game = page.frameLocator('iframe')
    await freezeGravity(page,game)
    const tap = key => game.getByText(key,{exact:true}).tap()
    await tap('Left')
    await expectCyan(page,2,1)
    await tap('Right')
    await expectCyan(page,5,1)
    await tap('Rotate')
    await expectCyan(page,4,0)
    await tap('Rotate')
    await expectCyan(page,3,1)
    await tap('Drop')
    assert.equal(await game.locator('#points').textContent(),'100')
    await page.locator('.back').tap()
    await page.locator('#demo').waitFor()
  })

  test(engine.name() + ' — first launch from the offline QR with no network or cache', async t => {
    assert.ok(offlineUrl.startsWith('data:text/html,'))
    const browser = await engine.launch(engine === chromium ? {channel:'chrome'} : {})
    t.after(() => browser.close())
    const page = await browser.newPage({
      viewport: {width:390,height:844}, isMobile:true, hasTouch:true, offline:true,
      serviceWorkers:'block'
    })
    page.setDefaultTimeout(5000)
    const requests = []
    page.on('request', r => requests.push(r.url()))
    await page.goto(offlineUrl, {waitUntil:'commit'})
    await page.locator('#go').tap()
    assert.equal(await page.title(),'QRazy Tetris')
    await page.getByText('Drop',{exact:true}).tap()
    assert.equal(await page.locator('#points').textContent(),'100')
    await page.locator('#hold').tap()
    assert.equal(await page.locator('#go').textContent(),'Resume')
    assert.deepEqual(requests,[])
  })

  test(engine.name() + ' — scan, play, lose, restart and reopen offline', async t => {
    const browser = await engine.launch(engine === chromium ? {channel:'chrome'} : {})
    t.after(() => browser.close())
    const context = await browser.newContext({
      viewport: {width:390,height:844}, isMobile:true, hasTouch:true, reducedMotion:'reduce'
    })
    context.setDefaultTimeout(12000)
    const page = await context.newPage()
    const errors = []
    const requests = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('request', r => requests.push(r.url()))
    await page.goto(url)
    const game = page.frameLocator('iframe')
    const go = game.locator('#go')
    const score = () => game.locator('#points').textContent()
    const control = key => game.locator('nav').getByText(key, {exact:true})
    await page.locator('#play').tap()
    await control('Drop').tap()
    assert.equal(await score(),'100')
    await freezeGravity(page,game)
    for(let n=0; n<17 && await go.isHidden(); n++) await control('Drop').tap()
    assert.match(await go.textContent(),/Game over/)
    const final = await score()
    await go.tap()
    assert.equal(await score(),'0')
    assert.equal(await game.locator('#best').textContent(),final)

    // Check keyboard play on its own, without alternating touch and keys mid-move.
    await expectCyan(page,3,1)
    await page.clock.runFor(760)
    await page.keyboard.press('Space')
    await page.clock.runFor(2000)
    assert.equal(await go.isVisible(),true)
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowLeft')
    await expectCyan(page,2,2)
    await page.keyboard.press('ArrowRight')
    await expectCyan(page,5,2)
    for (let i=0; i<5; i++) await page.keyboard.press('ArrowLeft')
    await expectCyan(page,0,2)
    for (let i=0; i<3; i++) await page.keyboard.press('ArrowRight')
    await expectCyan(page,5,2)
    await page.keyboard.press('ArrowUp')
    await expectCyan(page,4,1)
    await page.keyboard.press('ArrowDown')
    await expectCyan(page,4,14)
    assert.equal(await score(),'0')
    await page.locator('.scan').tap()
    const qr = page.locator('dialog img')
    for (const [label,file] of [['Web link','qr.png'],['Offline','offline.png']]) {
      await page.getByRole('button',{name:label, exact:true}).tap()
      await qr.evaluate(img=>img.decode())
      assert.equal(await qr.getAttribute('src'),file)
    }
    await page.getByRole('button',{name:'Close'}).tap()
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
    assert.ok(!requests.some(r=>r.endsWith('payload.txt')))
    assert.deepEqual(errors,[])
    await page.clock.resume()

    await context.setOffline(true)
    const offline = await context.newPage()
    await offline.goto(url)
    await offline.locator('#play').tap()
    await offline.frameLocator('iframe').getByText('Drop',{exact:true}).tap()
    assert.equal(await offline.frameLocator('iframe').locator('#points').textContent(),'100')
    const bare = await context.newPage()
    await bare.goto(home)
    await bare.locator('#demo').tap()
    await bare.getByText('Game ready').waitFor()

    await context.setOffline(false)
    const invalid = await context.newPage()
    await invalid.goto(url.slice(0,-1))
    await invalid.getByText(/unrecognized game/).waitFor()
    assert.equal(await invalid.locator('iframe').isVisible(),false)
  })
}

test('Camera reads a real QR from a simulated stream and releases the track', async t => {
  const browser = await chromium.launch({channel:'chrome'})
  t.after(() => browser.close())
  const page = await browser.newPage({reducedMotion:'reduce'})
  page.setDefaultTimeout(10000)
  await page.goto(home)
  await page.evaluate(async () => {
    const image = document.querySelector('.preview img')
    await image.decode()
    const camera = document.createElement('canvas')
    camera.width = 1280
    camera.height = 900
    const ctx = camera.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0,0,1280,900)
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = camera.captureStream(10)
      window.testTrack = stream.getVideoTracks()[0]
      setTimeout(() => ctx.drawImage(image,270,80,740,740),120)
      return stream
    }
  })
  await page.locator('#camera').click()
  await page.getByText('Game ready').waitFor()
  assert.equal(await page.evaluate(()=>window.testTrack.readyState),'ended')
  await page.locator('#reset').click()
  await page.evaluate(()=>{ navigator.mediaDevices.getUserMedia = async () => { throw new Error('denied') } })
  await page.locator('#camera').click()
  await page.getByText(/Camera unavailable/).waitFor()
  assert.ok(await page.locator('#upload').isEnabled())
})
