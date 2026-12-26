(()=>{
 const host=$('ur'),root=host.attachShadow({mode:'open'})
 const buttons=document.querySelectorAll('#people button')
 let day,request=0,n=0
 const style=`<style>
 *{box-sizing:border-box}
 :host{font:15px/1.5 "Noto Sans JP",sans-serif;color:#f8faff}
 .day,.row,nav,a,.line{display:flex;align-items:center;justify-content:space-between}
 button,a{font:inherit;color:inherit;background:#1e2231;border:1px solid #30384e;border-radius:13px;padding:6px 12px;text-decoration:none;cursor:pointer}
 main{padding:14px 12px calc(96px + env(safe-area-inset-bottom))}
 .day{margin:0 2px 14px;font-size:16px}
 .day button{font-size:15px}
 a{font-weight:700}
 article{background:#1d2130;border:1px solid #39445c;border-radius:23px;padding:18px 19px;margin-top:14px;box-shadow:0 4px #0003}
 h2{margin:0;font-size:17px}
 strong{font-size:43px;letter-spacing:-1px;line-height:1.5}
 small,footer{font-size:13px;color:#bdc9df}
 footer{text-align:center;margin-top:17px}
 .bar{height:10px;background:#343d55;border-radius:10px;overflow:hidden;margin:10px 0}
 .bar div{height:100%;background:var(--c);border-radius:10px}
 .row{border-top:1px solid #30384e;padding:13px 0;margin-top:6px}
 .row:last-child{padding-bottom:0}
 .num{color:var(--c);margin-top:6px}
 .pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
 .pair article{padding:16px}
 .pair strong{font-size:30px}
 .note{font-size:13px;color:#c5cfe4;line-height:1.85;margin-top:9px}
 nav{position:fixed;bottom:0;left:0;right:0;margin:auto;width:min(560px,100%);z-index:5;padding-bottom:env(safe-area-inset-bottom);padding:6px 7px calc(6px + env(safe-area-inset-bottom));background:#1d2130;border-top:1px solid #30384e}
 nav a{flex:1;flex-direction:column;justify-content:center;height:58px;gap:2px;border:0;color:#bdc9df;font-size:13px}
 nav a.active{background:#29364c;color:var(--c)}
 svg{vertical-align:middle}
 .chart{display:flex;justify-content:space-between;text-align:center;margin-top:20px}
 .chart i{display:block;background:#446782;width:22px;margin:0 auto 7px;border-radius:6px}
 .chart div:last-child i{background:var(--c)}
 .chart div{align-self:end;font-size:12px;color:#ccd7ee}
 @media(max-width:370px){.pair article{padding:10px}.pair strong{font-size:24px}.chart div{font-size:10px}}
 </style>`
 const keys=['summary','food','move','sleep'],colors=['#ffb6d6','#ffcb87','#88d9ff','#cab6ff'],labels=['まとめ','食事','運動','睡眠'],icons=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M4 3v6q3 4 6 0V3M7 3v18M19 21V3q-5 3-4 11h4','M15 4a1.5 1.5 0 1 1 0 .1M5 12l3-4 5-1 3 5 4 1M13 7l-3 8 5 2 1 5M10 15l-3 5H3','M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z']

 function draw(){
root.querySelector('nav').innerHTML=keys.map((k,i)=>'<a style="--c:'+colors[i]+'" class="'+(n===i?'active':'')+'" href="#'+k+'"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>'+labels[i]+'</a>').join('')
const card=(i,t,s)=>'<article style="--c:'+colors[i]+'"><h2>'+t+'</h2>'+s+'</article>',num=(v,u)=>'<div class=num><strong>'+v+'</strong> '+u+'</div>',row=(l,r)=>'<div class=row><span>'+l+'</span><b>'+r+'</b></div>',bar=p=>'<div class=bar><div style="width:'+Math.min(100,p)+'%"></div></div>'

 const [profiles,meals,activity,logs]=rows
 const p=profiles[0]||defaults
 const offset=p.sex==='male'?5:-161
 const basal=10*p.weight_kg+6.25*p.height_cm-5*p.age_years+offset
 const fmt=v=>v==null?'—':v.toLocaleString('en-US')
 const kcal=meals.length?sum(meals,'kcal'):null
 const ratio=Math.round(kcal*100/p.maintenance_kcal)
 const days=range(shiftDay(day,-6),7)
 const steps=days.map(d=>activity.find(a=>a.date===d)?.steps)
 const today=steps[6],prefix=isToday(day)?'今日の':'この日の'
 const act=activity.find(a=>a.date===days[6])||{}
 const moveRows=[
  act.active_kcal!=null?row('アクティブkcal',fmt(act.active_kcal)+' kcal'):'',
  act.exercise_min!=null?row('運動時間',fmt(act.exercise_min)+' 分'):'',
  act.distance_km!=null?row('距離',Number(act.distance_km).toFixed(2)+' km'):''
 ].join('')
 const food=card(1,prefix+'摂取カロリー',num(fmt(kcal),'kcal')+bar(ratio)+
  `<div class=line><small>維持の目安　約${fmt(p.maintenance_kcal)} kcal / 日</small><b>${kcal==null?'—':ratio+'%'}</b></div>`)
 const names={breakfast:'朝食',lunch:'昼食',snack:'間食',dinner:'夕食'}
 const jst=t=>new Date(Date.parse(t)+32400000).toISOString()
 const time=t=>jst(t).slice(11,16)
 const stamp=t=>jst(t).slice(5,10).replace('-','/')+'　'+time(t)
 const totals=new Map(),night=[]
 for(const log of logs){
  const d=jst(log.end_at).slice(0,10)
  totals.set(d,(totals.get(d)||0)+Date.parse(log.end_at)-Date.parse(log.start_at))
  if(d===days[6])night.push(log)
 }
 const minutes=ms=>Math.round(ms/60000)
 const m=minutes(totals.get(days[6]))
 const sleep=night.length?num(Math.floor(m/60),'時間 <strong>'+m%60+'</strong> 分'):num('—','時間')
 const avg=minutes([...totals.values()].reduce((a,b)=>a+b,0)/totals.size)
 const chart=steps.map((v,i)=>{
  const d=shiftDay(day,i-6)
  return `<div>${fmt(v)}<i style="height:${(v||0)*112/Math.max(1,...steps.map(x=>x||0))}px"></i>${d.getDate()}${'日月火水木金土'[d.getDay()]}</div>`
 }).join('')
 root.querySelector('section').innerHTML=[
  food+'<div class=pair>'+card(2,'歩数',num(fmt(today),'歩'))+card(3,'睡眠',sleep)+'</div>'+
   card(0,'基礎代謝の目安',num(fmt(Math.round(basal)),'kcal / 日')+
   `<div class=note>Mifflin–St Jeor式（${offset<0?'女性':'男性'}・安静時の推定値）<br>10 × ${p.weight_kg} kg ＋ 6.25 × ${p.height_cm} cm − 5 × ${p.age_years}歳 ${offset<0?'− 161':'＋ 5'}<br>＝ ${fmt(basal)} kcal / 日</div>`)+
   card(2,'1日の消費カロリーの目安',num(fmt(Math.round(basal*1.55)),'kcal / 日')+
   `<div class=note>基礎代謝 × 活動係数（ふつうの日 1.55）<br>ゆっくり過ごす日（× 1.4）　約${fmt(Math.round(basal*1.4))} kcal<br>よく動く仕事の日（× 1.7）　約${fmt(Math.round(basal*1.7))} kcal<br>維持の目安 約${fmt(p.maintenance_kcal)} kcal / 日と近い数字です</div>`),
  food+card(1,'食事の内訳',meals.map(r=>row((names[r.meal_type]||'食事')+'　<small>'+time(r.eaten_at)+'</small>',fmt(r.kcal)+' kcal')).join('')||'—'),
  card(2,prefix+'歩数',num(fmt(today),'歩')+bar((today||0)*100/p.workday_steps)+
   `<small>パート勤務日の目安　約${fmt(p.workday_steps)}歩（週${p.workdays_per_week}日）</small>`)+
   card(2,prefix+'運動',moveRows||'—')+
   card(2,'直近7日間の歩数','<div class=chart>'+chart+'</div>'),
  card(3,'睡眠時間',sleep+bar(m?100:0)+night.map(r=>`<div class=line><small>${stamp(r.start_at)}</small><small>${stamp(r.end_at)}</small></div>`).join(''))+
   card(3,'睡眠の記録',(night.map(r=>row('就寝',stamp(r.start_at))+row('起床',time(r.end_at))).join('')||row('就寝','—')+row('起床','—'))+
   row('直近7日間の平均',totals.size?Math.floor(avg/60)+'時間'+avg%60+'分':'—'))
 ][n]
 }
 const defaults={weight_kg:45.6,height_cm:153,age_years:26,sex:'female',maintenance_kcal:1800,workday_steps:10000,workdays_per_week:4}
 let rows
 root.addEventListener('click',event=>{
  const link=event.target.closest('a')
  if(!link)return
  event.preventDefault()
  n=keys.indexOf(link.hash.slice(1))
  draw()
  window.scrollTo(0,0)
 })
 async function load(){
  const id=++request,d=fmtDate(day),start=fmtDate(shiftDay(day,-6))
  const midnight=date=>date+'T00:00:00+09:00'
  const until=midnight(fmtDate(shiftDay(day,1)))
  root.innerHTML=style+`<main><div class=day><button>← 前日</button><b>${day.toLocaleDateString('ja-JP',{month:'long',day:'numeric',weekday:'short'})}</b><button>翌日 →</button></div><section></section><footer aria-live="polite">読み込み中…</footer></main><nav></nav>`
  root.querySelectorAll('.day button').forEach((b,i)=>b.onclick=()=>{
   day=shiftDay(day,i?1:-1)
   load()
  })
  rows=[[],[],[],[]]
  draw()
  const results=await Promise.allSettled([
   sb.from('urara_profiles').select('*').lte('effective_from',d).order('effective_from',{ascending:false}).limit(1),
   sb.from('urara_meals').select('eaten_at,meal_type,kcal').gte('eaten_at',midnight(d)).lt('eaten_at',until).order('eaten_at'),
   sb.from('urara_activity_daily').select('date,steps,active_kcal,exercise_min,distance_km').gte('date',start).lte('date',d),
   sb.from('urara_sleep_logs').select('start_at,end_at').gte('end_at',midnight(start)).lt('end_at',until).order('end_at')
  ].map(read))
  if(id!==request)return
  rows=results.map(r=>r.value||[])
  draw()
  const errors=results.filter(r=>r.status==='rejected')
  const footer=root.querySelector('footer')
  footer.textContent=!errors.length?'Museで入力した記録を表示します':
   errors.every(r=>['42P01','PGRST205'].includes(r.reason?.code))?'記録の表示は準備中です。':'一部の記録を取得できませんでした。'
  if(errors.length){
   const retry=document.createElement('button')
   retry.textContent='再読み込み'
   retry.onclick=load
   footer.append(retry)
  }
 }

 buttons.forEach((button,i)=>button.onclick=()=>{
  if(button.getAttribute('aria-pressed')==='true'){
   if(i)load()
   return
  }
  if(i)rememberView()
  buttons.forEach((b,j)=>{
   b.setAttribute('aria-pressed',i===j)
   b.setAttribute('aria-label',(j?'うらら':'れつ')+(i===j?'を表示中':'を表示'))
  })
  document.body.classList.toggle('ura',Boolean(i))
  host.hidden=!i
  if(i){
   n=0; day=new Date(viewDate)
   window.scrollTo(0,0)
   load()
  }else{
   request++
   host.replaceChildren()
   restorePosition()
  }
 })
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&!host.hidden)load()
 })
})()
