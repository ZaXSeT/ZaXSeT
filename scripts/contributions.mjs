// Render only what visitors can see on the public calendar. No API key is needed.
// Run with Node 22 or newer. Pass the path to a saved public calendar for an offline build.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const username = 'ZaXSeT'
const source = 'https://github.com/users/' + username + '/contributions'
const destination = fileURLToPath(new URL('../assets/',import.meta.url))

export async function publicCalendar(){
  const res=await fetch(source,{
    headers:{'User-Agent':username+'-profile-calendar','Accept-Language':'en-US','Accept':'text/html','Cache-Control':'no-cache'},
    signal:AbortSignal.timeout(25000)
  })
  if(!res.ok)throw new Error('Calendar request failed ('+res.status+')')
  return res.text()
}

export function parse(html){
  const attrs=s=>Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]))
  const tips=new Map()
  for(const [,raw,content] of html.matchAll(/<tool-tip\b([^>]+)>([^<]*)<\/tool-tip>/g)){
    const label=content.trim().match(/^(No|[\d,]+) contributions? on /)
    if(label)tips.set(attrs(raw).for,label[1]==='No'?0:Number(label[1].replaceAll(',','')))
  }
  let days=[]
  for(const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)){
    const {'data-date':date,'data-level':level,id}=attrs(tag)
    const count=tips.get(id)
    assert.match(date,/^\d{4}-\d\d-\d\d$/)
    assert.match(level,/^[0-4]$/)
    assert.ok(Number.isSafeInteger(count)&&count>=0&&((count>0)===(Number(level)>0)),'Missing or inconsistent count for '+date)
    days.push({date,count,level:Number(level)})
  }
  days.sort((a,b)=>a.date.localeCompare(b.date))
  assert.ok(days.length>=364&&days.length<=373,'Unexpected calendar size. Keeping previous graphics.')
  const start=Date.parse(days[0].date)
  assert.equal(new Date(start).getUTCDay(),0)
  days.forEach((d,i)=>assert.equal(Date.parse(d.date),start+i*86400000,'Unexpected gap in calendar'))
  const sum=days.reduce((s,d)=>s+d.count,0)
  const header=html.match(/id="js-contribution-activity-description"[^>]*>\s*([\d,]+)\s+contributions?/i)
  assert.ok(header&&Number(header[1].replaceAll(',',''))===sum,'Calendar and displayed total disagree')
  return {days,sum,active:days.filter(d=>d.count).length}
}

const ink=['#263342','#91503d','#cd7444','#ffa851','#ffe49a']
const month=d=>new Date(d).toLocaleString('en-US',{month:'short',timeZone:'UTC'})
const year=d=>d.slice(0,4)
const text=(x,y,copy,size=20,fill='#b1becc',weight=450,anchor='start',extra='')=>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" ${extra}>${copy}</text>`
const box=(x,y,level,s=17)=>`<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="4" fill="${ink[level]}"/>`

// Small, hand-drawn tabby in side view. The head and eyes keep their position
// while front and back paws move in opposite phases.
const tabby=`<g class="direction">
<g transform="translate(-39 -51) scale(3)" shape-rendering="crispEdges">
  <g class="stepB" fill="#bf612d"><path d="M11 12h3v4h1v1h-4zM18 12h3v4h1v1h-4z"/></g>
  <g class="body">
    <g class="tail"><path fill="#e4873f" d="M9 9h-3V7H5V3H4V2H1v1H0v3h1v3h2v2h2v1h5z"/><path fill="#934127" d="M2 7h3v2H2zM5 10h2v2H5z"/><path fill="#ffe3a6" d="M1 2h3v1h1v2H0V3h1z"/></g>
    <path fill="#ffad54" d="M7 8h2V7h11v2h2v4h-2v1H7z"/>
    <path fill="#d1662d" d="M10 7h2v3h-2zM14 7h2v2h-2zM7 10h2v2H7z"/>
    <path fill="#ffe5b3" d="M12 12h10v2H12z"/>
    <path fill="#ffaf55" d="M16 1h1v1h1v1h2V2h1V1h1V0h1v4h1v1h1v3h1v2h-2v1h-2v1h-4v-1h-2v-1h-1V4h1z"/>
    <path fill="#e76e39" d="M16 3h1v1h1v1h-2zM21 3h1V2h1v2h-2zM18 3h2v2h-2z"/>
    <path fill="#ffe8bf" d="M22 8h4v2h-2v1h-2v1h-4v-1h2v-1h2z"/>
    <path fill="#201e2a" d="M22 6h1v2h-1zM25 8h1v1h-1z"/>
    <path fill="#0b1220" d="M14 5h1V3h1V2h2v2h-1v2h1v4h-4V6h-1V5z"/>
    <path fill="#47536b" d="M14 5h1V3h1V2h1v2h-1v2h-2zM15 7h2v2h-2z"/>
  </g>
  <g class="stepA">
    <path fill="#f39847" d="M7 12h4v4h1v1H7zM16 12h3v4h1v1h-4z"/>
    <path fill="#ffe7bf" d="M7 16h5v1H7zM16 16h4v1h-4z"/>
  </g>
</g>
<g transform="translate(59 -30)"><g class="fly">
  <circle r="16" fill="url(#glow)"/><path fill="#fff7bc" d="M0 -8Q1 -1 7 0Q1 1 0 8Q-1 1 -7 0Q-1 -1 0 -8"/>
  <circle cx="-11" cy="5" r="1.6" fill="#ffb562"/><circle cx="-18" cy="7" r="1.2" fill="#ffca73"/>
</g></g>
</g>`

function motion(width,small,animated){
  const a=small?79:94,b=width-80,t=small?16:32
  const font='text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif}'
  const position='.walk{transform:translateX('+Math.round(width*.67)+'px)}'
  if(!animated)return '<style>'+font+position+' .highlight{display:none}</style>'
  return `<style>
  ${font}
  ${position}
  .tail{transform-origin:9px 10px}
  @keyframes walk{0%,100%{transform:translateX(${a}px)}48%,52%{transform:translateX(${b}px)}96%{transform:translateX(${a}px)}}
  @keyframes turn{0%,100%{transform:scaleX(1)}50%{transform:scaleX(-1)}98%{transform:scaleX(1)}}
  @keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-.7px)}}
  @keyframes paws{0%,100%{transform:translate(-1px,0)}25%{transform:translate(0,-1.5px)}50%{transform:translate(1px,0)}75%{transform:translate(0,0)}}
  @keyframes tail{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(13deg)}}
  @keyframes float{0%,100%{transform:translate(-2px,5px);opacity:.7}50%{transform:translate(2px,-6px);opacity:1}}
  @media(prefers-reduced-motion:no-preference){
    .walk{animation:walk ${t}s linear infinite;animation-delay:-${t*.27}s}
    .direction{animation:turn ${t}s step-end infinite;animation-delay:-${t*.27}s}
    .stepA,.stepB{animation:paws 640ms linear infinite}
    .stepB{animation-delay:-320ms}
    .body{animation:bounce 320ms linear infinite}
    .tail{animation:tail 1.6s cubic-bezier(.77,0,.175,1) infinite}
    .fly{animation:float 2s cubic-bezier(.77,0,.175,1) infinite}
  }
</style>`
}
export function render({days,sum,active},small=false,animated=true){
  const narrow=small==='narrow'
  const n=Math.ceil(days.length/7)
  const w=narrow?474:small?680:1240,h=narrow?791:small?565:334
  const first=days[0].date,last=days.at(-1).date
  const dates=month(first)+' '+year(first)+' – '+month(last)+' '+year(last)
  const heading=sum.toLocaleString('en-US')+' contributions'
  const left=narrow?24:small?30:36
  const range=`${first} to ${last}`
  let body=text(left,narrow?45:small?50:53,heading,small?34:35,'#fff5e7',650,'start','letter-spacing="-.9"')
  if(narrow){
    body+=text(left,80,active+' active days',22,'#ffba75',550)
    body+=text(w-left,80,dates,19,'#c7d1df',500,'end')
    body+=text(110,762,'Less',21)
    for(let i=0;i<5;i++)body+=box(173+25*i,746,i,19)
    body+=text(315,762,'More',21)
  }else if(!small){
    body+=text(w-left,51,dates,23,'#c7d1df',500,'end')
    body+=text(385,51,active+' active days',24,'#ffba75',550)
    body+='<circle cx="361" cy="43" r="3" fill="#778296"/>'
    body+=text(750,50,'Less',19,'#a9b7c9',450,'end')
    for(let i=0;i<5;i++)body+=box(761+21*i,35,i)
    body+=text(875,50,'More',19)
  }else{
    body+=text(w-left,49,active+' active days',25,'#c7d1df',500,'end')
    body+=text(left,537,dates,22,'#bfccdb')
    body+=text(379,537,'Less',21)
    for(let i=0;i<5;i++)body+=box(435+23*i,521,i,18)
    body+=text(w-left,537,'More',21,'#bfccdb',450,'end')
  }
  const rows=narrow?[0,Math.ceil(n/3),2*Math.ceil(n/3)]:small?[0,Math.ceil(n/2)]:[0]
  const cols=small?rows[1]:n, step=21, size=17
  const startX=small?78:Math.round((w-cols*step+4+38)/2)
  let highlights=''
  rows.forEach((from,r)=>{
    const top=narrow?150+r*201:small?(r===0?124:327):126
    const end=rows[r+1]??n
    const span=(end-from)*step-4
    const labels=[]
    for(let week=from;week<end;week++){
      const d=days[week*7].date
      if(week===from||d.slice(5,7)!==days[(week-1)*7].date.slice(5,7))labels.push([week-from,month(d)])
    }
    if(labels.length>1&&labels[1][0]<3)labels.shift()
    if(labels.length>1&&labels.at(-1)[0]>=end-from-1&&labels.at(-2)[0]>end-from-4)labels.pop()
    for(const [col,label] of labels){
      body+=text(Math.min(startX+col*step,startX+span-35),top+176,label,small?21:19,'#afbed0',500)
    }
    for(const [row,label] of [[1,'Mon'],[3,'Wed'],[5,'Fri']]){
      body+=text(startX-13,top+row*step+15,label,small?20:18,'#aebcce',450,'end')
    }
    for(let i=from*7;i<Math.min(end*7,days.length);i++){
      const d=days[i],x=startX+(Math.floor(i/7)-from)*step,y=top+i%7*step
      body+=box(x,y,d.level)
      if(d.level>0)highlights+=`<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="4"/>`
    }
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="title desc">
<title id="title">${heading} on ${active} active days</title>
<desc id="desc">${username} on GitHub, ${range}. Dark squares have no contributions. Lighter amber squares show more contributions.</desc>
${motion(w,small,animated)}
<defs>
  <linearGradient id="night" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0e1927"/><stop offset=".7" stop-color="#101c2a"/><stop offset="1" stop-color="#172333"/></linearGradient>
  <radialGradient id="glow"><stop stop-color="#ffdf86" stop-opacity=".96"/><stop offset="1" stop-color="#fe9740" stop-opacity="0"/></radialGradient>
  <linearGradient id="shine"><stop stop-color="#fff2bb" stop-opacity="0"/><stop offset=".5" stop-color="#fff2bb" stop-opacity=".28"/><stop offset="1" stop-color="#fff2bb" stop-opacity="0"/></linearGradient>
  <clipPath id="active">${highlights}</clipPath>
</defs>
<rect x=".8" y=".8" width="${w-1.6}" height="${h-1.6}" rx="18" fill="url(#night)" stroke="#304055" stroke-width="1.6"/>
${body}
<g class="highlight" clip-path="url(#active)"><g class="walk"><rect x="-64" y="110" width="128" height="${h-120}" fill="url(#shine)"/></g></g>
<g transform="translate(0 ${narrow?145:small?119:121})"><g class="walk">${tabby}</g></g>
</svg>
`
}

export function graphics(data){
  const graphs=[]
  for(const [suffix,size] of [['',false],['-compact',true],['-narrow','narrow']]){
    graphs.push(['contributions'+suffix+'.svg',render(data,size)])
    graphs.push(['contributions'+suffix+'-still.svg',render(data,size,false)])
  }
  return graphs
}
async function generate(){
  const data=parse(process.argv[2]?await readFile(process.argv[2],'utf8'):await publicCalendar())
  const graphs=graphics(data)
  await mkdir(destination,{recursive:true})
  for(const [file,svg] of graphs)await writeFile(resolve(destination,file),svg)
  console.log(`${data.sum} contributions, ${data.active} active days, ${data.days[0].date} through ${data.days.at(-1).date}`)
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await generate()
