'use strict'

const el = id => document.getElementById(id)
const map = el('map'), weeks = el('weeks'), walker = el('walker'), tip = el('tip')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const palette = ['#2d3d51','#a55b39','#d6783f','#ffab55','#ffe59a']
const source = 'https://raw.githubusercontent.com/ZaXSeT/ZaXSeT/main/docs/activity.json'
const interval = 300000
const dateFormatter = options => new Intl.DateTimeFormat('en-GB', {timeZone:'UTC',...options})
const full = dateFormatter({weekday:'short', day:'numeric', month:'long', year:'numeric'})
const short = dateFormatter({day:'numeric',month:'short',year:'numeric'})
const month = dateFormatter({month:'short'})
const print = (day,fmt=short) => fmt.format(new Date(day.date))
const count = day => `${day.count} contribution${day.count===1?'':'s'}`
const describe = day => `${print(day,full)} · ${count(day)}`
const byDate = date => days.findIndex(day => day.date === date)
const clamp = (value,min,max) => Math.max(min,Math.min(max,value))
let days = [], ranked = [], cells = [], columns = 0
let pinned = -1, current = -1, playing = false, hovered = false
let timer, landing, jump, dismiss, lastCheck = 0

function node(name, text, className) {
  const elem = document.createElement(name)
  if (text !== undefined) elem.textContent = text
  if (className) elem.className = className
  return elem
}

function draw() {
  if (!days.length) return
  const n = map.clientWidth >= 800 ? 53 : map.clientWidth >= 488 ? 27 : 18
  if (n !== columns) {
    columns = n
    map.style.setProperty('--cols',n)
    const fragment = document.createDocumentFragment()
    cells = []
    for (let start=0; start<days.length; start+=n*7) {
      const group = node('div','','group')
      const months = node('div','','months')
      const grid = node('div','','days')
      for (const [row,name] of [[2,'Mon'],[4,'Wed'],[6,'Fri']]) {
        const label = node('span',name,'weekday')
        label.style.gridArea = `${row} / 1`
        grid.append(label)
      }
      const startsMidMonth = days[start+14]?.date.slice(5,7)!==days[start].date.slice(5,7)
      let lastLabel = startsMidMonth ? -2 : -3
      for (let i=start; i<Math.min(start+n*7,days.length); i++) {
        const day = days[i], col = Math.floor((i-start)/7)
        if (i%7===0 && col-lastLabel>=3 && (i===start || day.date.slice(5,7)!==days[i-7].date.slice(5,7))) {
          const label = node('span',print(day,month))
          label.style.gridColumn = Math.min(col+2,n)
          months.append(label)
          lastLabel = col
        }
        const cell = node('button','','day')
        cell.style.gridArea = `${1+i%7} / ${col+2}`
        cell.style.setProperty('--fill',palette[day.level])
        cell.dataset.index = i
        cell.dataset.date = day.date
        cell.tabIndex = -1
        cell.setAttribute('aria-label',describe(day))
        if (i===ranked[0]) cell.classList.add('top')
        cell.addEventListener('pointerenter',event=>{
          if (event.pointerType==='touch') return
          hovered = true
          clearTimeout(timer)
          show(i,'hover')
        })
        cell.addEventListener('click',()=>select(i))
        cell.addEventListener('keydown',event=>{
          const target = {ArrowLeft:i-7,ArrowRight:i+7,ArrowUp:i-1,ArrowDown:i+1,Home:0,End:days.length-1}[event.key]
          if (target===undefined) return
          event.preventDefault()
          select(clamp(target,0,days.length-1))
          cells[pinned].focus()
        })
        grid.append(cell)
        cells.push(cell)
      }
      group.append(months,grid)
      fragment.append(group)
    }
    weeks.replaceChildren(fragment)
  }
  show(current<0?pinned:current,'resize')
}

function move(cell,mode) {
  const area = map.getBoundingClientRect(), box = cell.getBoundingClientRect()
  const x = box.left-area.left+box.width/2, y = box.top-area.top
  const justAppeared = walker.hidden
  walker.hidden = false
  const sprite = walker.getBoundingClientRect()
  const oldX = sprite.left-area.left+sprite.width*.35
  const distance = Math.hypot(x-oldX,y-(sprite.bottom-area.top))
  const instant = mode==='resize' || justAppeared || reduced.matches
  const duration = instant ? 0 : mode==='tour' ? clamp(distance*2.5,400,1950) : clamp(distance*.75,150,600)
  const left = x>area.width-sprite.width*.65 || (x>sprite.width*.65 && x<oldX)
  walker.classList.toggle('left',left)
  walker.style.transition = duration ? `transform ${duration}ms linear` : 'none'
  walker.style.transform = `translate3d(${x-sprite.width*.35}px,${y-sprite.height*.91-2}px,0)`
  clearTimeout(landing)
  jump?.cancel()
  if (!instant && current===ranked[0]) {
    landing = setTimeout(()=>{
      jump = el('hop').animate([
        {transform:'translateY(0)'},{transform:'translateY(-12px)',offset:.42,easing:'ease-in'},
        {transform:'translateY(0)',offset:.83},{transform:'translateY(-2px)',offset:.92},{transform:'translateY(0)'}
      ],{duration:440,easing:'ease-out'})
    },duration)
  }
  clearTimeout(dismiss)
  tip.hidden = mode!=='hover' && mode!=='pick'
  if (mode==='pick') dismiss = setTimeout(()=>{tip.hidden=true},2500)
  if (!tip.hidden) {
    tip.textContent = describe(days[current])
    const tx = clamp(x-tip.offsetWidth/2,0,area.width-tip.offsetWidth)
    tip.style.transform = `translate(${tx}px,${y+box.height+7}px)`
  }
}

function show(index,mode) {
  if (!days[index]) return
  const day = days[index]
  if (cells[current]) {
    cells[current].classList.remove('current')
    cells[current].tabIndex = -1
    cells[current].removeAttribute('aria-current')
  }
  current = index
  const cell = cells[index]
  cell.classList.add('current')
  cell.tabIndex = 0
  cell.setAttribute('aria-current','date')
  el('selected').textContent = print(day,full)
  el('amount').textContent = count(day)
  el('previous').disabled = index===0
  el('next').disabled = index===days.length-1
  move(cell,mode)
}

function schedule() {
  clearTimeout(timer)
  if (!playing || hovered || document.hidden) return
  timer = setTimeout(()=>{
    const index = ranked.indexOf(pinned)
    pinned = ranked[(index+1)%Math.min(3,ranked.length)]
    show(pinned,'tour')
    schedule()
  },4400)
}
function play(on) {
  playing = Boolean(on && ranked.length)
  el('tour').textContent = playing?'Pause':'Play'
  el('tour').setAttribute('aria-pressed',String(playing))
  schedule()
}
function select(i) {
  if (!days[i]) return
  play(false)
  pinned = i
  show(i,'pick')
  history.replaceState(null,'','#'+days[i].date)
}
map.addEventListener('pointerleave',()=>{
  tip.hidden = true
  if (!hovered) return
  hovered = false
  if (current!==pinned) show(pinned,'return')
  schedule()
})
map.addEventListener('keydown',event=>{
  if (event.key==='Escape') show(pinned,'return')
})
el('tour').onclick = ()=>{
  if (!ranked.length) return
  play(!playing)
  if (playing) {
    history.replaceState(null,'',location.pathname+location.search)
    pinned = ranked[0]
    show(pinned,'tour')
  }
}
el('previous').onclick = ()=>select(pinned-1)
el('next').onclick = ()=>select(pinned+1)
el('latest').onclick = ()=>select(days.length-1)
window.addEventListener('hashchange',()=>select(byDate(location.hash.slice(1))))
reduced.addEventListener('change',()=>{
  if (reduced.matches) play(false)
  draw()
})
new ResizeObserver(draw).observe(map)

function render(data) {
  if (JSON.stringify(data.days)===JSON.stringify(days)) return
  const firstLoad = !days.length
  const selected = location.hash.slice(1) || (playing ? '' : days[pinned]?.date)
  days = data.days
  ranked = days.map((_,i)=>i).filter(i=>days[i].count>0).sort((a,b)=>days[b].count-days[a].count || b-a)
  const target = byDate(selected)
  pinned = target>=0 ? target : ranked[0] ?? days.length-1
  el('total').textContent = data.sum.toLocaleString('en-US')
  el('active').textContent = `${ranked.length} active days`
  el('range').textContent = `${print(days[0])} – ${print(days.at(-1))}`
  el('peaks').replaceChildren(...ranked.slice(0,3).map(i=>{
    const day = days[i], button = node('button')
    button.append(node('span',print(day)),node('strong',day.count))
    button.setAttribute('aria-label',describe(day))
    button.onclick = ()=>select(i)
    return button
  }))
  el('tour').disabled = !ranked.length
  const auto = firstLoad ? target<0 && !reduced.matches : playing
  current = firstLoad && !reduced.matches ? days.length-1 : pinned
  columns = 0
  draw()
  if (current!==pinned) {
    walker.getBoundingClientRect()
    show(pinned,'tour')
  }
  play(auto)
}

async function read(url) {
  const response = await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(8500)})
  if (!response.ok) throw Error('Calendar unavailable')
  const data = await response.json()
  const list = data.days
  if (!Array.isArray(list) || list.length<365 || list.length>371 ||
    !list.every((d,i)=>Number.isInteger(d.count) && d.count>=0 && palette[d.level] &&
      Date.parse(d.date)===Date.parse(data.first)+86400000*i) ||
    list.at(-1).date!==data.last || list.reduce((sum,d)=>sum+d.count,0)!==data.sum) throw Error('Incomplete calendar')
  return data
}
async function refresh(manual=false) {
  if (el('refresh').disabled) return
  el('refresh').disabled = true
  el('status').textContent = 'Checking GitHub…'
  try {
    const data = await read(source+'?v='+(manual ? Date.now() : Math.floor(Date.now()/interval)))
    render(data)
    lastCheck = Date.now()
    el('status').textContent = 'Checked at '+new Date(lastCheck).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
  } catch {
    if (!days.length) {
      try { render(await read('activity.json')) } catch { el('selected').textContent = 'Calendar unavailable' }
    }
    el('status').textContent = days.length ? 'Showing saved data' : 'Could not reach GitHub'
  } finally {
    el('refresh').disabled = false
  }
}
el('refresh').onclick = ()=>refresh(true)
document.addEventListener('visibilitychange',()=>{
  if (!document.hidden && Date.now()-lastCheck>=interval) refresh()
  schedule()
})
setInterval(()=>{ if (!document.hidden) refresh() },interval)
refresh()
