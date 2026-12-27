// Draw once at a low resolution so the skyline stays on a whole-pixel grid.
function drawSky() {
  const sky = document.querySelector('#sky')
  const w = sky.width = Math.round(innerWidth / 3)
  const h = sky.height = Math.round(innerHeight / 3)
  const ctx = sky.getContext('2d')
  let seed = 88
  function rand(max) {
    seed = seed * 16807 % 2147483647
    return Math.floor(seed / 2147483647 * max)
  }
  function rect(color,x,y,width=1,height=1) {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x),Math.round(y),width,height)
  }
  const skyColor = ctx.createLinearGradient(0,0,0,h)
  for (const [stop,color] of [[0,'#060b21'],[.46,'#101f49'],[.68,'#1d4178'],[.8,'#4968bd'],[.9,'#fa8679']]) {
    skyColor.addColorStop(stop,color)
  }
  rect(skyColor,0,0,w,h)
  for (let i = 0; i < w*h/440; i++) {
    const x = rand(w), y = rand(h*.8)
    rect(['#def9ff','#5785c8','#7db3ff','#3b548d'][rand(4)],x,y)
    if (!rand(16)) {
      rect('#68bfff',x-1,y,3)
      rect('#68bfff',x,y-1,1,3)
      rect('#fff',x,y)
    }
  }
  const moon = innerWidth < 600 ? 0 : Math.min(w,h)/21
  for (let y=-Math.floor(moon);y<=moon;y++) {
    for (let x=-Math.floor(moon);x<=moon;x++) {
      if (x*x+y*y < moon*moon && Math.hypot(x-.48*moon,y+.3*moon) > moon*.95) {
        rect(y<moon*.55 ? '#fff4b6' : '#ffd275', w*.91+x,h*.105+y)
      }
    }
  }
  for (let i=0; i<18; i++) {
    const x = rand(w), y = h*.69+rand(h*.17)
    rect('#81aaff3d',x,y,rand(55)+10)
    rect('#81aaff3d',x+6,y-2,rand(20)+3,2)
  }
  for (const [layer,wall] of ['#253f79','#122858','#08112d','#050b20'].entries()) {
    for (let x=-4;x<w;) {
      const width = 5+rand(10)+layer*3
      const height = Math.round(h*(.11-layer*.028))+rand(h*.13)
      const top = h-height
      rect(wall,x,top,width,height)
      rect(wall,x+2,top-2,width-5,2)
      if (!rand(4)) {
        rect(wall,x+4,top-10,1,8)
        rect('#ff7596',x+4,top-10)
      }
      const light = ['#55deed','#ffd678','#619af3','#f86b92'][rand(4)]
      for (let y=top+3;y<h;y+=3) {
        for (let col=x+2;col<x+width-2;col+=3) {
          if (!rand(3)) rect(rand(3) ? '#3862ab88' : light,col,y,2)
        }
      }
      x+=width+rand(4)
    }
  }
}
drawSky()
window.addEventListener('resize',drawSky)
