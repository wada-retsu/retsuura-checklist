// 行動タブ（窓口AIダッシュボード）　2026-12-31 マリナ試作
// 1日 = 5:00〜翌1:00。時刻は「その日の0:00からの分」（翌0:30 = 1470）。
// データ: desk_days.payload（窓口AIの書き出し、schema v1）＋ health_daily（起床・就寝）＋ daily_checks（習慣のチェック時刻）
// 項目を増やす時は、書き出し側で payload.tracks / stats に1件足すだけでよい。kind が下の deskKinds に無い行は表示しない。
const DESK={start:300,end:1500,x0:38,x1:352,maxRows:6}
const DESK_COLORS={present:'#c4e37a',away:'#4a5268',unknown:'#363c50','制作':'#ffbd83','AI・開発':'#86d6ff','視聴':'#ff98ae','ゲーム':'#b9a8ff','ブラウザ':'#7fd8c8','その他':'#8a93ad','操作なし':'#3a4157','離席':'#4a5268',voice:'#c4e37a',ai:'#86d6ff',habit:'#ffdd77'}
const DESK_LABELS={present:'在席',away:'離席',unknown:'不明'}
const deskX=m=>DESK.x0+(Math.min(DESK.end,Math.max(DESK.start,m))-DESK.start)/(DESK.end-DESK.start)*(DESK.x1-DESK.x0)
const hm=m=>m==null?'—':Math.floor(m/60)%24+':'+String(Math.round(m)%60).padStart(2,'0')
const minOf=(iso,date)=>iso==null?null:Math.round((new Date(iso)-new Date(date+'T00:00:00+09:00'))/60000)
const deskColor=v=>DESK_COLORS[v]||'#8a93ad'
const deskTitle=(s,e,t)=>`<title>${hm(s)}–${hm(e)} ${escapeText(t)}</title>`
// 行の描き方。h は行の高さ。戻り値は SVG の断片。
const deskKinds={
 state:(t,y,h)=>t.segs.map(([s,e,v])=>`<rect x="${deskX(s)}" y="${y}" width="${Math.max(1,deskX(e)-deskX(s))}" height="${h}" rx="2" fill="${deskColor(v)}">${deskTitle(s,e,DESK_LABELS[v]||v)}</rect>`).join(''),
 category:(t,y,h)=>t.segs.map(([s,e,v,detail])=>`<rect x="${deskX(s)}" y="${y}" width="${Math.max(1,deskX(e)-deskX(s))}" height="${h}" rx="2" fill="${deskColor(v)}">${deskTitle(s,e,v+(detail?' '+detail:''))}</rect>`).join(''),
 density:(t,y,h)=>{
  const w=(deskX(DESK.start+t.step)-deskX(DESK.start)),top=Math.max(1,...t.series[0].values.map((_,i)=>t.series.reduce((a,s)=>a+(s.values[i]||0),0)))
  return t.series[0].values.map((_,i)=>{
   let acc=0
   return t.series.map(s=>{const n=s.values[i]||0;if(!n)return'';const bh=Math.max(1.5,n/top*h);acc+=bh;return `<rect x="${deskX(DESK.start+i*t.step)+.5}" y="${y+h-acc}" width="${w-1}" height="${bh}" fill="${deskColor(s.key)}"><title>${hm(DESK.start+i*t.step)}〜 ${escapeText(s.label)} ${n}回</title></rect>`}).join('')
  }).join('')
 },
 marks:(t,y,h)=>t.marks.map(([m,label])=>`<circle cx="${deskX(m)}" cy="${y+h/2}" r="3" fill="${deskColor(t.key)}">${deskTitle(m,m,label)}</circle>`).join('')
}
const deskRowH={state:11,category:11,density:20,marks:8}
function deskTimeline(p,sleep,habits,sel){
 const tracks=[...(p?.tracks||[]),habits].filter(t=>t&&deskKinds[t.kind])
 let y=16
 const rows=tracks.map(t=>{const h=deskRowH[t.kind],svg=`<text x="0" y="${y+h-2}" class="dl">${escapeText(t.label)}</text>`+deskKinds[t.kind](t,y,h);y+=h+6;return svg}).join('')
 const ticks=[6,9,12,15,18,21,24].map(hr=>`<line x1="${deskX(hr*60)}" x2="${deskX(hr*60)}" y1="12" y2="${y-4}" class="dg"/><text x="${deskX(hr*60)}" y="9" class="dt">${hr%24}</text>`).join('')
 const sun=sleep.wake==null?'':`<path d="M${deskX(sleep.wake)} ${y-2}l-4 6h8z" fill="#ffdd77"/><text x="${deskX(sleep.wake)}" y="${y+15}" class="dt">起 ${hm(sleep.wake)}</text>`
 const moon=sleep.bed==null?'':`<path d="M${deskX(sleep.bed)} ${y-2}l-4 6h8z" fill="#b9a8ff"/><text x="${deskX(sleep.bed)}" y="${y+15}" class="dt">寝 ${sleep.bed>DESK.end?'>':''}${hm(sleep.bed)}</text>`
 const night=[sleep.wake!=null&&sleep.wake>DESK.start?[DESK.start,sleep.wake]:null,sleep.bed!=null&&sleep.bed<DESK.end?[sleep.bed,DESK.end]:null].filter(Boolean).map(([s,e])=>`<rect x="${deskX(s)}" y="12" width="${deskX(e)-deskX(s)}" height="${y-16}" class="dn"/>`).join('')
 const hit=(p?.blocks||[]).map((b,i)=>`<rect x="${deskX(b.s)}" y="12" width="${Math.max(4,deskX(b.e)-deskX(b.s))}" height="${y-16}" class="dh${i===sel?' on':''}" data-desk-block="${i}"/>`).join('')
 return `<svg class="deskLine" viewBox="0 0 356 ${y+20}" role="img" aria-label="5時から翌1時までの行動">${night}${ticks}${rows}${sun}${moon}${hit}</svg>`
}
function deskLegend(p){
 const seen=new Map()
 for(const t of p?.tracks||[]){
  if(t.kind==='category')t.segs.forEach(([,,v])=>v!=='操作なし'&&seen.set(v,v))
  if(t.kind==='density')t.series.slice(1).forEach(s=>seen.set(s.key,s.short||s.label))
 }
 return `<div class="deskKeys">${[...seen].map(([k,l])=>`<span><i style="background:${deskColor(k)}"></i>${escapeText(l)}</span>`).join('')}</div>`
}
const deskStat=s=>`<span class="deskStat"><small>${escapeText(s.label)}</small><b>${s.fmt==='min'?duration(s.value):escapeText(s.value)+(s.unit||'')}</b></span>`
function deskRow(b,i,sel){
 const tags=[b.voice?`声 ${b.voice}`:'',b.ai?`AI ${b.ai}`:''].filter(Boolean).map(t=>`<em>${t}</em>`).join('')
 const more=[...(b.lines||[]).map(l=>`<p>${escapeText(l)}</p>`),b.apps?.length?`<p class="sub">${b.apps.map(([a,m])=>escapeText(a)+' '+duration(m)).join('　')}</p>`:'',(b.habits||[]).length?`<p class="sub">習慣 ${b.habits.map(escapeText).join('・')}</p>`:''].join('')
 return `<details class="deskRow${b.kind==='離席'?' off':''}" data-desk-row="${i}"${i===sel?' open':''}><summary><i style="background:${deskColor(b.kind)}"></i><span class="num">${hm(b.s)}–${hm(b.e)}</span><b>${escapeText(b.title)}</b>${tags}</summary>${more||'<p class="sub">詳しい記録はありません</p>'}</details>`
}
function deskBlocks(p,habitMarks,sel){
 const list=(p?.blocks||[]).map((b,i)=>({...b,i,habits:habitMarks.filter(([m])=>m>=b.s&&m<b.e).map(([,l])=>l)}))
 if(!list.length)return '<p class="sub">区間の記録はまだありません</p>'
 // 画面に出すのは在席中の区間だけ（長い順に maxRows 件、並びは時刻順）。離席と短い区間は最後の1行に畳む。
 const keep=new Set(list.filter(b=>b.kind!=='離席').sort((a,b)=>(b.e-b.s)-(a.e-a.s)).slice(0,DESK.maxRows).map(b=>b.i))
 const shown=list.filter(b=>keep.has(b.i)),rest=list.filter(b=>!keep.has(b.i))
 const away=rest.filter(b=>b.kind==='離席').length,other=rest.length-away
 const label=[away?`離席 ${away} 件`:'',other?`短い区間 ${other} 件`:''].filter(Boolean).join('・')
 return shown.map(b=>deskRow(b,b.i,sel)).join('')+(rest.length?`<details class="deskMore"><summary>${label}を開く</summary>${rest.map(b=>deskRow(b,b.i,sel)).join('')}</details>`:'')
}
let deskSel=-1,deskBlocksNow=[],deskDayStats=''
async function deskView(d){
 const ds=fmtDate(d),next=fmtDate(shiftDay(d,1))
 const [rows,health,checks]=await Promise.all([
  read(sb.from('desk_days').select('payload,generated_at').eq('date',ds)).catch(()=>null),
  read(sb.from('health_daily').select('date,woke_at,asleep_at').gte('date',ds).lte('date',next)).catch(()=>[]),
  read(sb.from('daily_checks').select('item_key,done_at').eq('date',ds).eq('done',true)).catch(()=>[])
 ])
 const p=rows?.[0]?.payload
 // 起床は当日の行の woke_at、就寝はその夜＝翌日の行の asleep_at（health_daily は起床日で集計）
 const sleep={wake:minOf(health.find(r=>r.date===ds)?.woke_at,ds),bed:minOf(health.find(r=>r.date===next)?.asleep_at,ds)}
 const names=Object.fromEntries(SECTIONS.flatMap(s=>s.items))
 const habitMarks=checks.filter(r=>r.done_at).map(r=>[minOf(r.done_at,ds),names[r.item_key]||r.item_key]).filter(([m])=>m>=DESK.start&&m<DESK.end).sort((a,b)=>a[0]-b[0])
 const habits=habitMarks.length?{key:'habit',label:'習慣',kind:'marks',marks:habitMarks}:null
 const stat=k=>p?.stats?.find(s=>s.key===k)
 const awake=sleep.wake!=null&&sleep.bed!=null?sleep.bed-sleep.wake:null
 const desk=stat('desk')?.value??null
 const pct=awake>0&&desk!=null?Math.round(100*desk/awake):null
 const toy=`<div class="toy"><div>デスク在席</div><strong>${desk==null?'—':duration(desk)}</strong>
 ${pct==null?'':'<div class="track"><div style="width:'+Math.min(100,pct)+'%"></div></div>'}
 <div>起床 ${hm(sleep.wake)}　就寝 ${hm(sleep.bed)}</div><div class="sub2">${awake?'起きていた '+duration(awake)+(pct==null?'':' の '+pct+'%'):'睡眠データなし'}</div>${art(6)}</div>`
 const stats=(p?.stats||[]).filter(s=>s.key!=='desk').map(deskStat).join('')
 const notice=p?`窓口AI ${p.level==='L3'?'発話ログ対応':p.level==='L2'?'要約あり':'時刻のみ'}　${new Date(rows[0].generated_at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})} 書き出し`:'窓口AIの記録はまだ届いていません'
 deskSel=-1
 deskBlocksNow=(p?.blocks||[]).map(b=>({...b,habits:habitMarks.filter(([m])=>m>=b.s&&m<b.e).map(([,l])=>l)}))
 deskDayStats=stats
 return toy+card(`<div class="row"><b>行動の流れ</b><span class="sub">5:00〜翌1:00</span></div>${deskTimeline(p,sleep,habits,deskSel)}${deskLegend(p)}<div class="deskStats">${stats}</div>`,'deskCard')+
 card(`<div class="row"><b>何をしていたか</b><span class="sub">タップで詳しく</span></div>${deskBlocks(p,habitMarks,deskSel)}<p class="sub deskNote">${notice}${p?'　声の回数は周囲の音・通話相手も含む':''}</p>`,'deskCard deskList')+
 (p?.transcripts?.length?card('<details><summary>発話ログ（0〜24時） '+p.transcripts.length+'件</summary>'+
 p.transcripts.map(r=>'<p style="white-space:pre-wrap;overflow-wrap:anywhere">'+escapeText(r.time.slice(11,19))+' '+escapeText(({heard:'声',wake:'呼びかけ',ack:'応答',reply:'AI'})[r.event]||r.event)+'　'+escapeText(r.text||r.reply||r.request||r.word)+'</p>').join('')+'</details>','deskCard'):'')
}
// 時間帯バーをタップ → その区間の行を開く（他は閉じる）。行を開いた時はバー側も強調する。
panel.addEventListener('click',e=>{
 const hit=e.target.closest('[data-desk-block]')
 if(!hit)return
 deskPick(+hit.dataset.deskBlock,true)
})
panel.addEventListener('toggle',e=>{
 const row=e.target.closest?.('[data-desk-row]')
 if(!row)return
 if(row.open)deskPick(+row.dataset.deskRow,false)
 else if(!panel.querySelector('[data-desk-row][open]'))deskPick(-1,false)
},true)
function deskPick(i,openRow){
 deskSel=i
 panel.querySelectorAll('[data-desk-block]').forEach(r=>r.classList.toggle('on',+r.dataset.deskBlock===i))
 const b=deskBlocksNow[i],box=panel.querySelector('.deskStats')
 // 選んでいる間は数字の段をその区間の数字に替える（画面の高さを増やさないため）
 if(box)box.innerHTML=b?[{label:hm(b.s)+'〜',value:b.e-b.s,fmt:'min'},{label:'声',value:b.voice||0,unit:'回'},{label:'AIとの会話',value:b.ai||0,unit:'回'},{label:'習慣',value:b.habits.length,unit:'件'}].map(deskStat).join(''):deskDayStats
 box?.classList.toggle('pick',!!b)
 panel.querySelectorAll('.deskList').forEach(l=>l.classList.toggle('focus',!!b))
 panel.querySelectorAll('[data-desk-row]').forEach(r=>{
  const me=+r.dataset.deskRow===i
  if(openRow)r.open=me
  else if(!me&&r.open)r.open=false
  if(me&&openRow)r.closest('.deskMore')?.setAttribute('open','')
 })
}
async function enableDesk(){
 const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),3000)
 try{
  const {data,error}=await sb.rpc('desk_allowed').abortSignal(ctl.signal)
  if(error||data!==true)return
  tabs.desk='行動'
  extensions.desk=deskView
  setupLife()
 }catch{}finally{clearTimeout(timer)}
}
