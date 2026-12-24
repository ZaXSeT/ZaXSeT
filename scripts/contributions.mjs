// Use only the logged-out contribution calendar. The Actions token is not
// passed to the calendar endpoint. All counts and levels come from GitHub.
import assert from 'node:assert/strict'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tabby} from './tabby.mjs'

const root = new URL('../', import.meta.url)
const username = 'ZaXSeT'
const site = 'https://zaxset.github.io/ZaXSeT/'
const dayMs = 86400000
const dateISO = ms => new Date(ms).toISOString().slice(0, 10)
const localToday = () => new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Jakarta'}).format(new Date())
const format = (date, options) => new Intl.DateTimeFormat('en-GB', {timeZone:'UTC', ...options}).format(new Date(date))
const shortDate = day => format(day.date, {day:'numeric',month:'short',year:'numeric'})
const tooltip = day => `${format(day.date, {weekday:'long',day:'numeric',month:'long',year:'numeric'})} · ${day.count} contribution${day.count === 1 ? '' : 's'}`
const palette = ['#2d3d51','#a55b39','#d6783f','#ffab55','#ffe59a']
const file = name => new URL(name,root)

export function parseYear(html,year) {
  const attributes = s => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]))
  const tips = new Map()
  for (const [,raw,copy] of html.matchAll(/<tool-tip\b([^>]+)>([^<]*)<\/tool-tip>/g)) {
    const label=copy.trim().match(/^(No|[\d,]+) contributions? on /)
    if(label)tips.set(attributes(raw).for,label[1]==='No'?0:Number(label[1].replaceAll(',','')))
  }
  const days=[]
  for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const {'data-date':date,'data-level':level,id}=attributes(tag)
    const count=tips.get(id)
    assert.match(date,/^\d{4}-\d\d-\d\d$/)
    assert.match(level,/^[0-4]$/)
    assert.ok(Number.isSafeInteger(count)&&count>=0&&((count>0)===(Number(level)>0)), 'Invalid day '+date)
    days.push({date,count,level:Number(level)})
  }
  days.sort((a,b)=>a.date.localeCompare(b.date))
  const start = Date.UTC(year,0,1)
  assert.equal(days.length, (Date.UTC(year+1,0,1)-start)/dayMs, 'Incomplete public calendar for '+year)
  days.forEach((d,i)=>assert.equal(d.date,dateISO(start+i*dayMs),'Missing or duplicate date'))
  const header=html.match(/id="js-contribution-activity-description"[^>]*>\s*([\d,]+)\s+contributions?/i)
  assert.ok(header && Number(header[1].replaceAll(',',''))===days.reduce((s,d)=>s+d.count,0),'Calendar total mismatch')
  return days
}

async function readYear(year,today) {
  const end = today.startsWith(String(year))?today:year+'-12-31'
  const response=await fetch('https://github.com/users/'+username+'/contributions?to='+end,{
    headers:{'User-Agent':'ZaXSeT-public-calendar','Accept-Language':'en-US','Accept':'text/html','Cache-Control':'no-cache'},
    signal:AbortSignal.timeout(22000)
  })
  if(!response.ok)throw Error('Calendar request failed ('+response.status+')')
  return parseYear(await response.text(),year)
}

// Align the first week with Sunday. A year-filtered request includes today's
// public activity even when the default UTC calendar still ends yesterday.
export async function calendar(today=localToday(),load=readYear) {
  const end=Date.parse(today)
  const start=end-(364+new Date(end).getUTCDay())*dayMs
  const first=dateISO(start)
  const years=[]
  for(let y=new Date(start).getUTCFullYear(); y<=new Date(end).getUTCFullYear();y++)years.push(y)
  const days=(await Promise.all(years.map(y=>load(y,today)))).flat().filter(d=>d.date>=first&&d.date<=today)
  assert.equal(days[0].date,first)
  assert.equal(days.at(-1).date,today)
  assert.equal(days.length,365+new Date(end).getUTCDay())
  days.forEach((d,i)=>assert.equal(d.date,dateISO(start+i*dayMs)))
  const sum=days.reduce((s,d)=>s+d.count,0)
  const active=days.filter(d=>d.count>0).length
  const peak=days.reduce((best,d)=>d.count>=best.count?d:best)
  return {first,last:today,sum,active,peak:peak.date,days}
}

const width=14, label=40, total=label+53*width
const svg=(w,h,name,art)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img"><title>${name}</title>${art}</svg>\n`
const text=(x,y,s,px=12)=>`<text x="${x}" y="${y}" font-family="Segoe UI,Arial,sans-serif" font-size="${px}" font-weight="500" fill="#8594a8">${s}</text>`
function catGraphic(still,scale=1){
  const css=still?'':`<style>
@media(prefers-reduced-motion:no-preference){
.stepA,.stepB{animation:paws 600ms linear infinite}.stepB{animation-delay:-300ms}
.body{animation:bounce 300ms linear infinite}.tail{transform-origin:9px 10px;animation:tail 1.5s ease-in-out infinite}
.fly{animation:float 2s ease-in-out infinite}}
@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-.7px)}}
@keyframes paws{0%,100%{transform:translate(-1px,0)}25%{transform:translate(0,-1.5px)}50%{transform:translate(1px,0)}75%{transform:translate(0,0)}}
@keyframes tail{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(13deg)}}
@keyframes float{0%,100%{transform:translate(-2px,5px);opacity:.6}50%{transform:translate(2px,-6px);opacity:1}}
</style>`
  return `${css}<defs><radialGradient id="glow"><stop stop-color="#ffd966"/><stop offset="1" stop-color="#fe9740" stop-opacity="0"/></radialGradient></defs><g transform="scale(${scale})">${tabby}</g>`
}
function trail(data,still){
  const peakIdx=data.days.findIndex(d=>d.date===data.peak)
  const target=label+width*Math.floor(peakIdx/7)+width/2
  const from=target<total/2?total-31:label+28
  const face=from>target?-1:1
  const stop=Math.min(total-30,Math.max(27,target))
  const pause=stop-face*17
  const cat=catGraphic(still,.69)
  const styles=still?'':`<style>
@media(prefers-reduced-motion:no-preference){
.walk{animation:patrol 16s linear infinite}.face{animation:turn 16s step-end infinite}
.jump{animation:jump 16s cubic-bezier(.32,0,.45,1) infinite}.heart{animation:heart 16s ease-in-out infinite}}
@keyframes patrol{
0%,7%,96%,100%{transform:translateX(${from}px)}
40%,42%{transform:translateX(${pause}px)}
45%,59%{transform:translateX(${stop}px)}
62%{transform:translateX(${pause}px)}}
@keyframes turn{0%,100%{transform:scaleX(${face})}55%{transform:scaleX(${-face})}98%{transform:scaleX(${face})}}
@keyframes jump{0%,41%,45%,49%,53%,100%{transform:translateY(0)}43%,51%{transform:translateY(-10px)}}
@keyframes heart{0%,44%,61%,100%{opacity:0;transform:translateY(3px)}48%,56%{opacity:1;transform:translateY(-3px)}}
</style>`
  return svg(total,65,'The cat visits the busiest day, '+shortDate(data.days[peakIdx]),`${styles}
<path d="M${label} 57H${total}" stroke="#72859a" opacity=".32" stroke-dasharray="2 3"/>
<path d="M${target-5} 58h10l-5 6Z" fill="#ee9342"/>
<g transform="translate(0 54)"><g class="walk" style="transform:translateX(${stop}px)"><g class="face" style="transform:scaleX(${face})"><g class="jump">${cat}</g></g></g></g>
<g transform="translate(${stop} 8)"><path class="heart" fill="#ff8a58" d="M0 6l-6-6v-3l2-2h2l2 2 2-2h2l2 2v3Z"/></g>`)
}

function months(data){
  const labels=[]
  for(let i=0;i<data.days.length;i+=7){
    const day=data.days[i]
    if(i===0||day.date.slice(5,7)!==data.days[i-7].date.slice(5,7))labels.push({week:i/7,month:format(day.date,{month:'short'})})
  }
  if(labels[1]?.week<3)labels.shift()
  return svg(total,23,'Months',labels.map(d=>text(Math.min(total-24,label+d.week*width),16,d.month)).join(''))
}

export function block(data){
  const peak=data.days.find(d=>d.date===data.peak)
  const version=data.peak+'-'+data.first
  const img=(filename,w,alt,tip='')=>`<img src="./assets/calendar/${filename}" width="${w}" align="middle" alt="${alt}"${tip?' title="'+tip+'"':''}>`
  const motion=parts.map(([index,,w])=>`<a href="${site}" title="Explore the interactive contribution calendar"><picture><source media="(prefers-reduced-motion: reduce)" srcset="./assets/calendar/cat-${index}-still.svg?v=${version}">${img('cat-'+index+'.svg?v='+version,w,'Explore contributions')}</picture></a>`).join('')
  const labels=parts.map(([index,,w])=>`<a href="${site}">${img('months-'+index+'.svg?v='+data.first,w,'Months')}</a>`).join('')
  const rows=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((weekday,r)=>{
    let line=`<a href="${site}">${img(weekday+'.svg',label,weekday)}</a>`
    for(let i=r;i<data.days.length;i+=7){
      const day=data.days[i], graphic=day.date===data.peak&&day.count>0?'peak':day.level
      const description=tooltip(day)
      line+=`<a href="${site}#${day.date}">${img(graphic+'.svg',width,shortDate(day)+' · '+day.count,description)}</a>`
    }
    if(r > (data.days.length-1)%7)line+=img('blank.svg',width,'')
    return line
  })
  const header=`**${data.sum.toLocaleString('en-US')} contributions** · ${data.active} active days · [Explore ↗](${site})`
  const caption=`<sub>${shortDate(data.days[0])} – ${shortDate(data.days.at(-1))} &nbsp; · &nbsp; Busiest day &nbsp; <a href="${site}#${peak.date}">${peak.count} on ${shortDate(peak)}</a></sub>`
  const lines=[motion,...rows,labels].map(line=>`<span dir="ltr">${line}</span>`)
  return [header,'',`<pre dir="rtl" align="center">${lines.join('\n')}</pre>`,'',caption].join('\n')
}

// Keep the track and labels aligned with 14px cells when README images
// would otherwise be individually shrunk by max-width on a phone.
const parts=[[0,0,156],[1,156,156],[2,312,156],[3,468,156],[4,624,158]]
function crop(image,offset,w){
  return image.replace('width="'+total+'"','width="'+w+'"').replace('viewBox="0 0 '+total+' ','viewBox="'+offset+' 0 '+w+' ')
}

export async function publish(data) {
  const readme=await readFile(file('README.md'),'utf8')
  const pattern=/(<!-- calendar:start -->)[\s\S]*?(<!-- calendar:end -->)/
  assert.ok(pattern.test(readme),'Missing calendar markers')
  const body=readme.replace(pattern,(_,a,b)=>a+'\n\n'+block(data)+'\n\n'+b)
  const assets={
    'blank.svg':svg(14,16,'',''),
    'peak.svg':svg(14,16,'Busiest day','<rect x="1" y="1" width="12" height="14" rx="3" fill="#ffde90"/><path d="M7 2.5 8.4 6 12 6.6 9.2 9l.8 3.5L7 10.6l-3 1.9.8-3.5L2 6.6 5.6 6Z" fill="#7e390e"/>')
  }
  for (const [index,offset,w] of parts){
    assets['cat-'+index+'.svg']=crop(trail(data,false),offset,w)
    assets['cat-'+index+'-still.svg']=crop(trail(data,true),offset,w)
    assets['months-'+index+'.svg']=crop(months(data),offset,w)
  }
  palette.forEach((color,n)=>assets[n+'.svg']=svg(14,16,'Contribution level '+n,`<rect x="1" y="1" width="12" height="14" rx="3" fill="${color}"/>`))
  for(const day of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']){
    assets[day+'.svg']=svg(label,16,day,text(1,12,day))
  }
  await mkdir(file('assets/calendar/'),{recursive:true})
  await mkdir(file('docs/'),{recursive:true})
  for(const [name,art] of Object.entries(assets))await writeFile(file('assets/calendar/'+name),art)
  await writeFile(file('docs/cat.svg'),svg(120,64,'Tabby',`<g transform="translate(42 58)">${catGraphic(false)}</g>`))
  await writeFile(file('docs/activity.json'),JSON.stringify(data,null,0)+'\n')
  await writeFile(file('README.md'),body)
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const data=await calendar()
  await publish(data)
  console.log(`${data.first} through ${data.last} · ${data.sum} public contributions · peak ${data.peak}`)
}
