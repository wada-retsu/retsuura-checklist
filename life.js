const tabs={check:'習慣',food:'食事',water:'水',move:'運動',sleep:'睡眠',art:'創作'}
const modes={check:'チェック',week:'週',month:'月',history:'履歴'}
let active='week',version=0
const panel=$('life')
function setupLife(){
 const paths=['M4 4h16v16H4z M7 12l3 3 7-7','M4 3v7h6V3 M7 3v18 M19 21V3q-5 3-5 11h5','M12 2Q4 12 4 14a8 8 0 0 0 16 0Q20 12 12 2Z','M2 13h5l3-9 4 16 3-7h5','M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z','M3 21l5-1L21 7l-4-4L4 16z M14 6l4 4']
 document.querySelector('nav').innerHTML=Object.entries(tabs).map(([k,t],i)=>`<button style="--t:${palette[i]}" data-tab="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="${paths[i]}"/></svg>${t}</button>`).join('')
 $('modes').innerHTML=Object.entries(modes).map(([k,t])=>`<button data-mode="${k}">${t}</button>`).join('')
 $('modes').onclick=e=>{if(e.target.dataset.mode)showTab(e.target.dataset.mode,e.detail)}
}
const weekly=k=>['week','water','move','sleep'].includes(k)
function navigateDate(n){
 if(active==='month')return new Date(viewDate.getFullYear(),viewDate.getMonth()+n,1)
 return shiftDay(viewDate,n*(weekly(active)?7:1))
}
async function showTab(name,pointer){
 const enter=pointer && active!==name
 if(enter && (!modes[name] || name==='week')){
  const tab=name==='week'?'check':name
  playMotion(document.querySelector('nav [data-tab="'+tab+'"] svg'),
   [{scale:'.9'},{scale:'1.14'},{scale:'1'}],220)
 }
 rememberView()
 active=name
 window.scrollTo(0,0)
 const pending=refreshLife(),v=version
 await pending
 if(v===version)restorePosition()
 if(enter && v===version)revealContent(name==='check'?$('dailyList'):name==='history'?$('tab-history'):panel)
}
const card=(html,c='')=>`<div class="card ${c}">${html}</div>`
const range=(d,n)=>Array.from({length:n},(_,i)=>fmtDate(shiftDay(d,i)))
const monday=d=>shiftDay(d,-((d.getDay()+6)%7))
const sum=(rows,k)=>rows.reduce((a,r)=>a+Number(r[k]||0),0)
function streak(d,test){
 let n=0
 while(n<31 && test(fmtDate(shiftDay(d,-n))))n++
 return n+(n===31?'+':'')
}
async function read(query){
 const {data,error}=await query
 if(error)throw error
 return data
}
async function refreshLife(){
 const v=++version,d=new Date(viewDate),k=active
 const habit=Object.hasOwn(modes,k)
 $('modes').classList.toggle('hidden',!habit)
 const unit=weekly(k)?'週':k==='month'?'月':'日'
 $('prevDay').textContent='← 前'+unit
 $('nextDay').textContent=(unit==='日'?'翌日':'次'+unit)+' →'
 $('dateLabel').textContent=dateLabel(d)
 const index=habit?0:Object.keys(tabs).indexOf(k)
 document.documentElement.style.setProperty('--acc',palette[index])
 if(panel.dataset.view!==k)$('summaryToy').replaceChildren()
 if(panel.dataset.view!==k)$('insight').replaceChildren()
 const scoresReady=renderScores(d,habit?'habit':k,v).catch(console.warn)
 const historyReady=legacyTab(k)
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===(habit?'check':k)))
 document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===k))
 panel.classList.toggle('hidden',['check','history'].includes(k))
 const changed=panel.dataset.view!==k
 panel.dataset.view=k
 if(panel.classList.contains('hidden'))return Promise.all([scoresReady,historyReady])
 if(changed)panel.innerHTML=card('読み込み中…')
 try{
 const renderer={week:matrix,month:matrix,water:waterView,...extensions}[k]
 const html=renderer?await renderer(d,k):card('同期準備中')
 if(version===v){
  panel.innerHTML=html
  const banner=panel.querySelector('.toy')
  if(banner)$('summaryToy').replaceChildren(banner)
 }
 await scoresReady
 }catch(e){if(version===v)$('summaryToy').replaceChildren();if(version===v)panel.innerHTML=card('読み込めません。通信・ログイン・追加SQLの適用状況を確認してください。<button class="secondary" data-action="retry">再試行</button>')}
}
async function matrix(d,k){
 const first=k==='week'?monday(d):new Date(d.getFullYear(),d.getMonth(),1)
 const days=range(first,k==='week'?7:new Date(d.getFullYear(),d.getMonth()+1,0).getDate())
 const end=new Date((days.at(-1)<fmtDate(new Date())?days.at(-1):fmtDate(new Date()))+'T00:00:00')
 const from=fmtDate(shiftDay(end,-30))
 const rows=await read(sb.from('daily_checks').select('item_key,date').eq('done',true).gte('date',from).lte('date',fmtDate(end)))
 const set=new Set(rows.map(r=>r.date+r.item_key))
 const elapsed=days.filter(x=>x<=fmtDate(end))
 const habits=SECTIONS.flatMap(s=>s.items)
 const today=fmtDate(new Date())
 const mark=x=>x===today?' class="today"':''
 if(k==='week')return habitBanner(set,fmtDate(d))+card(`<div class="scroll gridWeek"><table><thead><tr><th>${days[0].slice(5)}〜${days[6].slice(5)}</th>${days.map((x,i)=>`<th${mark(x)}><button data-day="${x}" aria-current="${x===fmtDate(d)?'date':'false'}">${'月火水木金土日'[i]}<br>${+x.slice(-2)}</button></th>`).join('')}</tr></thead>
 <tbody>${habits.map(([key,t])=>`<tr><th>${t}</th>${days.map(x=>`<td${mark(x)}><button aria-label="${x} ${t}" aria-pressed="${set.has(x+key)}" data-action="habit" data-key="${key}" data-date="${x}" ${x>today?'disabled':''}>${set.has(x+key)?'✓':x>today?'':'·'}</button></td>`).join('')}</tr>`).join('')}</tbody></table></div>`,'matrix')
 const items=[...SECTIONS.flatMap(s=>s.items),['manga','漫画']]
 const rate=n=>elapsed.length?Math.round(100*n/elapsed.length)+'%':'—'
 const count=key=>elapsed.filter(x=>set.has(x+key)).length
 return card(`<b>${days[0].slice(5)} 〜 ${days.at(-1).slice(5)}　${rate(ALL_KEYS.reduce((n,key)=>n+count(key),0)/TOTAL)}</b>
 <p class="sub">今日までの20項目（未来は除外）・漫画は別集計<br>項目別の連続日数と達成率　横にスクロール →</p>
 <div class="scroll"><table><thead><tr><th>習慣</th>${days.map(x=>`<th>${x.slice(-2)}</th>`).join('')}</tr></thead><tbody>${items.map(([key,t])=>`<tr><th>${t}<small>${streak(end,x=>set.has(x+key))}日 ・ ${rate(count(key))}</small></th>${days.map(x=>set.has(x+key)?'<td class="yes">✓</td>':`<td>${elapsed.includes(x)?'·':''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,'matrix')
}
function meter(n,goal,unit){
 const pct=Math.round(n/goal*100)
 const sleep=unit==='分'
 return `<div class="row"><b><span class="big">${sleep?duration(n):+n.toFixed(1)}</span> / ${sleep?duration(goal):goal+' '+unit}</b><b>${n>=goal?'達成！ ':''}${pct}%</b></div><div class="bar"><div style="width:${Math.min(100,pct)}%"></div></div>`
}
const field=(name,t,val='',min=1)=>`<label>${t}<input type="number" name="${name}" value="${val??''}" min="${min}" max="99999" ${min?'required':'step="0.1"'}></label>`
const settings=(kind,html)=>card(`<details><summary>設定を変更（2人で共有）</summary><form data-kind="${kind}">${html}<button class="primary">保存</button></form></details>`)
const pref=async kind=>(await read(sb.from('life_settings').select('*').eq('kind',kind).maybeSingle()))||{}
async function waterView(d){
 const ds=fmtDate(d),days=range(monday(d),7)
 const config=await pref('water')
 const {goal=2250,a=150,b=400}=config
 const rows=await read(sb.from('water_logs').select('*').gte('date',fmtDate(shiftDay(d,-30))).lte('date',days[6]).order('created_at',{ascending:false}))
 const day=rows.filter(r=>r.date===ds),total=sum(day,'ml')
 const amounts=days.map(x=>sum(rows.filter(r=>r.date===x),'ml'))
 const recorded=amounts.filter(Boolean)
 return bannerToy(2,total,goal,"ml")+weekCalendar(d,amounts,"水分量","ml",`連続 ${streak(d,x=>rows.some(r=>r.date===x))} 日　記録日平均 ${Math.round(recorded.reduce((a,b)=>a+b,0)/(recorded.length||1))} ml`)+
 card(`<h3>飲んだ量を追加</h3><div class="flex">${[a,b].map(n=>`<button data-action="drink" data-ml="${n}">＋ ${n} ml</button>`).join('')}</div>`,'hero')+
 settings('water',field('goal','目標 ml',goal)+field('a','カップ 1 • ml',a)+field('b','カップ 2 • ml',b))+
 card(`<h3>記録 • ${day.length} 回</h3>`+day.map(r=>`<div class="histrow">${fmtTime(r.created_at)}　${r.ml} ml<button class="small" style="flex:none" data-action="undo" data-id="${r.id}">取り消す</button></div>`).join(''))
}

function weekCalendar(d,values,title,unit,caption=''){
 const days=range(monday(d),7)
 return card(`<div class="row"><b>${title}（${unit}）</b><span class="sub">${days[0].slice(5)} 〜 ${days[6].slice(5)}</span></div>
 <div class="calendar">${days.map((x,i)=>`<button data-day="${x}" aria-pressed="${x===fmtDate(d)}">
 ${'月火水木金土日'[i]}<strong>${Number(x.slice(-2))}</strong>${unit==='ml'?`<i class="volume"><i style="height:${100*values[i]/Math.max(1,...values)}%"></i></i>`:''}<span>${escapeText(values[i]??'—')}</span></button>`).join('')}</div>
 ${caption?'<div class="sub">'+caption+'</div>':''}`,'calendarCard')
}
panel.addEventListener('click',e=>{
 const day=e.target.closest('[data-day]')?.dataset.day
 if(!day)return
 viewDate=new Date(day+'T00:00:00')
 window.scrollTo(0,0)
 loadDay()
})
const extensions={},actions={
 habit:async b=>{
 const {date,key:item_key}=b.dataset,done=b.getAttribute('aria-pressed')!=='true'
 const row={date,item_key,done,done_at:done?new Date().toISOString():null,updated_by:currentUserLabel||null}
 await read(sb.from('daily_checks').upsert(row,{onConflict:'date,item_key'}))
 if(date===fmtDate(viewDate)){checks[item_key]=row;render()}
 },
 drink:b=>read(sb.from('water_logs').insert({date:fmtDate(viewDate),ml:+b.dataset.ml})),
 undo:b=>read(sb.from('water_logs').delete().eq('id',b.dataset.id).select().single()),
 retry:()=>{}
}
async function saveLife(fn){
 const v=version
 panel.inert=true
 try{await fn();if(version===v)await refreshLife()}
 catch(e){alert('保存できませんでした。通信と設定を確認してください。')}
 finally{panel.inert=false}
}
panel.onclick=e=>{
 const b=e.target.closest('[data-action]')
 if(b?.dataset.action==='habit'){
 if(b.disabled)return
 b.disabled=true
 const v=version
 actions.habit(b).then(()=>{
 if(version!==v)return
 const done=b.getAttribute('aria-pressed')!=='true'
 b.setAttribute('aria-pressed',done)
 b.textContent=done?'✓':'·'
 if(b.dataset.date===fmtDate(viewDate)){
  const n=panel.querySelectorAll('[data-date="'+b.dataset.date+'"][aria-pressed=true]').length
  $('summaryToy').innerHTML=bannerToy(0,n,TOTAL,'項目')
 }
 if(e.detail)popCheck(b,done)
 renderScores(new Date(viewDate),'habit',v).catch(console.warn)
 }).catch(()=>alert('保存できませんでした。再試行してください。')).finally(()=>b.disabled=false)
 return
 }
 if(b)saveLife(()=>actions[b.dataset.action](b))
}
panel.onsubmit=e=>{
 e.preventDefault()
 const kind=e.target.dataset.kind,values=Object.fromEntries(new FormData(e.target))
 saveLife(()=>kind==='meal'?saveMeal(values):read(sb.from('life_settings').upsert({kind,...values})))
}

const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
let pressed
function releasePress(){
 pressed?.classList.remove('pressing')
 pressed=null
}
document.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return
 releasePress()
 pressed=e.target.closest('button:enabled,summary,.checkrow,.toggle')
 const box=pressed?.querySelector('.box') || pressed
 box?.getAnimations().filter(a=>a.id==='reveal').forEach(a=>a.cancel())
 pressed?.classList.add('pressing')
},true)
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{
 if(e.isPrimary)releasePress()
},true)
window.addEventListener('blur',releasePress)

const motionEase='cubic-bezier(.23,1,.32,1)'
function playMotion(el,frames,duration){
 if(!el||reduceMotion.matches)return
 el.getAnimations().filter(a=>a.id==='reveal').forEach(a=>a.cancel())
 el.animate(frames.map(frame=>({...frame,easing:motionEase})),{id:'reveal',duration})
}
function revealContent(el){
 playMotion(el,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],220)
}
function popCheck(box,done){
 if(!box||reduceMotion.matches)return
 // Separate scale from the press transform so release can settle independently.
 playMotion(box,done?[{scale:'.9'},{scale:'1.05',offset:.45},{scale:'1'}]:
                     [{scale:'1'},{scale:'.92'},{scale:'1'}],done?180:140)
 if(done){
  const glyph=document.createElement('span')
  glyph.style.display='inline-block'
  glyph.append(box.firstChild)
  box.append(glyph)
  playMotion(glyph,[{transform:'translateY(2px) scale(.65)'},
   {transform:'translateY(-2px) scale(1.22)',offset:.45},{transform:'none'}],180)
 }
}

// Keep native details semantics and the existing lazy-loading toggle handler.
const folds=new Map()
function settleFold(card){
 const state=folds.get(card)
 if(!state)return
 folds.delete(card)
 state.animation.cancel()
 card.open=state.open
 card.style.removeProperty('overflow')
 card.style.removeProperty('interpolate-size')
}
panel.addEventListener('click',e=>{
 const summary=e.target.closest('summary')
 if(!summary)return
 const card=summary.parentElement
 if(!e.detail||reduceMotion.matches){
  settleFold(card)
  return
 }
 e.preventDefault()
 const previous=folds.get(card)
 const open=!(previous?.open ?? card.open)
 const from=card.offsetHeight
 previous?.animation.cancel()
 card.open=true
 card.style.overflow='clip'
 const dynamic=open && CSS.supports('interpolate-size','allow-keywords')
 if(dynamic)card.style.interpolateSize='allow-keywords'
 const to=dynamic?'auto':(open?card.offsetHeight:summary.offsetHeight)+'px'
 const animation=card.animate([{height:from+'px'},{height:to}],
  {duration:240,easing:motionEase})
 folds.set(card,{open,animation})
 animation.onfinish=()=>{
  if(folds.get(card)?.animation===animation)settleFold(card)
 }
})
reduceMotion.addEventListener('change',()=>{
 if(reduceMotion.matches){
  for(const card of folds.keys())settleFold(card)
  for(const a of document.getAnimations())if(a.id==='reveal')a.cancel()
 }
})

function art(t){return `<svg class="art" viewBox="0 0 140 130"><g fill="#fff" stroke="#192135" stroke-width="3" stroke-linejoin="round"><path d="M20 27l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM115 84l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/><circle cx="113" cy="24" r="4" fill="#ff8ea7"/><ellipse cx="68" cy="114" rx="37" ry="5" fill="#172239" opacity=".15" stroke="none"/><g transform="rotate(9 68 65)"><path fill="${['#ffda62','#fff5d9','#e6faff','#ffda62','#ffe48b','#fff2cf'][t]}" stroke-width="4" d="${['M60 22Q68 8 76 22L88 44 112 48Q127 51 116 63L99 80 102 104Q102 116 89 110L68 99 46 110Q32 116 34 101L37 79 19 61Q10 50 25 47L48 44Z','M22 68a46 46 0 1 0 92 0a46 46 0 1 0-92 0','M68 13Q110 59 107 78A39 37 0 0 1 29 78Q26 59 68 13Z','M68 110Q-2 60 33 32Q51 19 68 40Q88 17 105 34Q135 61 68 110Z','M83 16A49 49 0 1 0 117 87Q56 89 83 16Z','M29 26Q29 18 39 18H95L110 35V101Q110 110 99 110H39Q29 110 29 99Z'][t]}"/><g transform="translate(${t===4?-13:0} 0)" fill="#192135"><ellipse cx="54" cy="62" rx="2" ry="5"/><ellipse cx="80" cy="62" rx="2" ry="5"/><path d="M61 72q6 10 13 0" fill="none" stroke-linecap="round"/><path stroke="#ff908d" stroke-width="6" stroke-linecap="round" d="M44 72h5m36 0h5"/></g></g></g></svg>`}
const palette=['#83ebbf','#ffbd83','#86d6ff','#ff98ae','#b9a8ff','#ffdd77']
function habitBanner(set,date){
 return bannerToy(0,ALL_KEYS.filter(key=>set.has(date+key)).length,TOTAL,'項目')
}
function bannerToy(i,n,goal,unit){
 const label=['習慣の達成数','摂取エネルギー','水分量','ランニング','睡眠時間','漫画の進捗'][i]
 const pct=goal>0&&n!=null?Math.round(100*n/goal):null
 const detail=pct==null?(n==null?'データなし':'記録済み'):n>=goal?'目標達成！':'あと '+Math.round((goal-n)*10)/10+' '+unit
 return `<div class="toy"><div>${label}</div><strong>${n==null?'—':+Number(n).toFixed(2)}</strong> ${goal>0?'/ '+Number(goal):''} ${unit}
 ${pct==null?'':'<div class="track"><div style="width:'+Math.max(0,Math.min(100,pct))+'%"></div></div>'}
 <div>${detail}　${pct==null?'':pct+'%'}</div>${art(i)}</div>`
}
history.scrollRestoration='manual'
let positions={},tracking=false,expanded={}
function restoreView(){
 try{
  const state=JSON.parse(sessionStorage.getItem('toyView'))
  if(state && (Object.hasOwn(modes,state.tab)||Object.hasOwn(tabs,state.tab))){
   active=state.tab
   positions=state.positions||{}
   expanded=state.expanded||{}
   if(state.today===fmtDate(new Date()))viewDate=new Date(state.date+'T00:00:00')
  }
 }catch{}
 tracking=true
}
function rememberView(){
 if(!tracking)return
 positions[active]=scrollY
 expanded[active]=Array.from(panel.querySelectorAll('details'),d=>d.open)
 try{sessionStorage.setItem('toyView',JSON.stringify({tab:active,date:fmtDate(viewDate),today:fmtDate(new Date()),positions,expanded}))}catch{}
}
function restorePosition(){
 panel.querySelectorAll('details').forEach((d,i)=>{
  if(expanded[active]?.[i]!=null)d.open=expanded[active][i]
 })
 window.scrollTo(0,positions[active]||0)
}
addEventListener('pagehide',rememberView)
document.addEventListener('visibilitychange',()=>{if(document.hidden)rememberView()})
