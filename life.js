const tabs={check:'習慣',food:'食事',water:'水',move:'運動',sleep:'睡眠',art:'創作'}
const modes={check:'チェック',week:'週',month:'月',history:'履歴'}
let active='week',version=0
const panel=$('life')
function setupLife(){
 const paths=['M4 4h16v16H4z M7 12l3 3 7-7','M4 3v7h6V3 M7 3v18 M19 21V3q-5 3-5 11h5','M12 2Q4 12 4 14a8 8 0 0 0 16 0Q20 12 12 2Z','M2 13h5l3-9 4 16 3-7h5','M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z','M3 21l5-1L21 7l-4-4L4 16z M14 6l4 4']
 document.querySelector('nav').innerHTML=Object.entries(tabs).map(([k,t],i)=>`<button data-tab="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="${paths[i]}"/></svg>${t}</button>`).join('')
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
 active=name
 window.scrollTo(0,0)
 const pending=refreshLife(),v=version
 await pending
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
 $('insight').replaceChildren()
 renderScores(d,habit?'habit':k,v).catch(console.warn)
 legacyTab(k)
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===(habit?'check':k)))
 document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===k))
 panel.classList.toggle('hidden',['check','history'].includes(k))
 if(panel.classList.contains('hidden'))return
 panel.innerHTML=card('読み込み中…')
 try{
 const renderer={week:matrix,month:matrix,water:waterView,...extensions}[k]
 const html=renderer?await renderer(d,k):card('同期準備中')
 if(version===v)panel.innerHTML=html
 }catch(e){if(version===v)panel.innerHTML=card('読み込めません。通信・ログイン・追加SQLの適用状況を確認してください。<button class="secondary" data-action="retry">再試行</button>')}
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
 if(k==='week')return card(`<div class="scroll gridWeek"><table><thead><tr><th>${days[0].slice(5)}〜${days[6].slice(5)}</th>${days.map((x,i)=>`<th${mark(x)}><button data-day="${x}" aria-current="${x===fmtDate(d)?'date':'false'}">${'月火水木金土日'[i]}<br>${+x.slice(-2)}</button></th>`).join('')}</tr></thead>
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
 return weekCalendar(d,amounts,"水分量","ml",`連続 ${streak(d,x=>rows.some(r=>r.date===x))} 日　記録日平均 ${Math.round(recorded.reduce((a,b)=>a+b,0)/(recorded.length||1))} ml`)+
 card(meter(total,goal,'ml')+`<p>${total>=goal?'目標に届きました':'あと '+(goal-total)+' ml'}</p><div class="flex">${[a,b].map(n=>`<button data-action="drink" data-ml="${n}">＋ ${n} ml</button>`).join('')}</div>`,'hero')+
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
