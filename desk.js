// 行動タブ（窓口AIダッシュボード）　2026-12-31 マリナ試作 / 2027-01-01 図を大きく・ページ名と手元の表示（マリナ）
// 1日 = 5:00〜翌1:00。時刻は「その日の0:00からの分」（翌0:30 = 1470）。
// データ: desk_days.payload（窓口AIの書き出し、schema v1）＋ health_daily（起床・就寝）＋ daily_checks（習慣のチェック時刻）
// 項目を増やす時は、書き出し側で payload.tracks / stats に1件足すだけでよい。kind が下の deskKinds に無い行は表示しない。
// 2027-01-01 から読む任意の項目（無ければ従来表示）:
//  blocks[].titles  … [[ページ名,分]] / [[アプリ,ページ名,分]] / [{app,title,min}] / ["ページ名"]（pages も同じ扱い）
//  blocks[].apps[i][2] … そのアプリのページ名一覧（[[名,分]] か ["名"]）
//  blocks[].hand    … [[手元,分]] / {keyboard:分,...} / [{key,min}] / "keyboard"
//  tracks に key:'hand'（kind:'category' か 'state' か 'hand'）の行、payload.hand（1日の手元の合計、blocks[].hand と同じ形）
// 2027-01-01 記録側の実形式も受ける（REPORT-desk-record.md）: blocks[].hands [[表示名,分]]、tracks key:'hands'（segs の値は表示名）、
//  payload.hands {step, labels:{キー:表示名}, minutes:{キー:分}, segs}。labels の表示名はキーに引き直して色・表示を揃える
// 2027-01-01 複合ラベル（手元カメラとPC画面の突き合わせ、REPORT-activity-combined.md）: tracks key:'doing'（segs の値はラベル）、
//  payload.doing {step, labels:[並び], minutes:{ラベル:分}, segs, signals}、blocks[].doing [[ラベル,分]]。図では一番上の「行動」行に出す
const DESK={start:300,end:1500,x0:36,x1:354,maxRows:8,halves:[[300,900],[900,1500]],view:[300,1500]}
const DESK_COLORS={present:'#c4e37a',away:'#4a5268',unknown:'#363c50','制作':'#ffbd83','AI・開発':'#86d6ff','視聴':'#ff98ae','ゲーム':'#b9a8ff','ブラウザ':'#7fd8c8','その他':'#8a93ad','操作なし':'#3a4157','離席':'#4a5268',voice:'#c4e37a',ai:'#86d6ff',habit:'#ffdd77',
 keyboard:'#a3b5ff',mouse:'#a3b5ff',paper:'#ffe9a8',memo:'#ffe9a8',tablet:'#ff9fe0',pen:'#ff9fe0',other:'#7d8599','手元なし':'#363c50',phone:'#ffb36b',laptop:'#9fe0c8',
 'ミューズとやり取り':'#86d6ff','PC作業':'#a3b5ff','動画視聴':'#ff98ae','メモ書き':'#ffe9a8','スマホ':'#ffb36b','タブレットで絵・漫画':'#ff9fe0','手元のノートPC':'#9fe0c8','手元の作業（スマホ・メモ等）':'#d9c9a3','不明':'#4a5268'}
const DESK_LABELS={present:'在席',away:'離席',unknown:'不明'}
const DESK_HAND={keyboard:'キー・マウス',mouse:'マウス',paper:'メモ・紙',memo:'メモ・紙',tablet:'タブレット',pen:'タブレット',phone:'スマホ',laptop:'ノートPC',other:'手元その他',unknown:'手元不明',none:'手元なし'}
const deskHandLabel=k=>DESK_HAND[k]||k
const DESK_HAND_ALIAS={'入力':'keyboard','キーボード':'keyboard','キーボード・マウス':'keyboard','紙メモ':'paper','紙':'paper','メモ':'paper','電子ペン':'tablet','ペン':'tablet','その他':'other','不在・不明':'unknown','不明':'unknown','手元のノートPC':'laptop','ノートPC':'laptop'}
const deskHandKey=k=>DESK_HAND[k]?k:DESK_HAND_ALIAS[k]||Object.keys(DESK_HAND).find(x=>DESK_HAND[x]===k)||k
const deskX=m=>DESK.x0+(Math.min(DESK.view[1],Math.max(DESK.view[0],m))-DESK.view[0])/(DESK.view[1]-DESK.view[0])*(DESK.x1-DESK.x0)
const deskIn=(s,e)=>e>DESK.view[0]&&s<DESK.view[1]
const hm=m=>m==null?'—':Math.floor(m/60)%24+':'+String(Math.round(m)%60).padStart(2,'0')
const minOf=(iso,date)=>iso==null?null:Math.round((new Date(iso)-new Date(date+'T00:00:00+09:00'))/60000)
const deskColor=v=>DESK_COLORS[v]||'#8a93ad'
const deskTitle=(s,e,t)=>`<title>${hm(s)}–${hm(e)} ${escapeText(t)}</title>`
const deskNum=x=>{const n=+x;return Number.isFinite(n)?n:0}
const deskSegRect=(s,e,y,h,fill,t)=>`<rect x="${deskX(s)}" y="${y}" width="${Math.max(1,deskX(e)-deskX(s))}" height="${h}" rx="3" fill="${fill}">${deskTitle(s,e,t)}</rect>`
const deskIsHand=t=>t.key==='hand'||t.key==='hands'||t.kind==='hand'
const deskIsDoing=t=>t.key==='doing'
// ドーナツの一覧は幅が狭いので短い名前で出す（図の帯・凡例・区間は元の名前）
const DESK_DOING_SHORT={'ミューズとやり取り':'ミューズ','タブレットで絵・漫画':'絵・漫画','手元の作業（スマホ・メモ等）':'手元の作業','手元のノートPC':'ノートPC'}
// 複合ラベルの行（無ければ payload.doing.segs から作る）
const deskDoingTrack=p=>(p?.tracks||[]).find(deskIsDoing)||(Array.isArray(p?.doing?.segs)&&p.doing.segs.length?{key:'doing',kind:'category',label:'行動',segs:p.doing.segs}:null)
// payload.hands / payload.hand がオブジェクト形（minutes・labels・segs を持つ）か
const deskHandObj=p=>[p?.hands,p?.hand].find(h=>h&&typeof h==='object'&&!Array.isArray(h)&&(h.minutes||h.labels||h.segs))
// 記録側の labels（キー→表示名）を表示名→キーの引き直しに足す
function deskLearnHand(p){for(const [k,l] of Object.entries(deskHandObj(p)?.labels||{}))if(DESK_HAND[k]&&typeof l==='string'&&!DESK_HAND[l])DESK_HAND_ALIAS[l]=k}
const deskHandTrack=p=>(p?.tracks||[]).find(deskIsHand)||(Array.isArray(deskHandObj(p)?.segs)&&deskHandObj(p).segs.length?{key:'hands',kind:'category',label:'手元',segs:deskHandObj(p).segs}:null)
// 行の描き方。h は行の高さ。戻り値は SVG の断片。いま描いている半日（DESK.view）に掛かる分だけ描く。
const deskKinds={
 state:(t,y,h)=>(t.segs||[]).filter(([s,e])=>deskIn(s,e)).map(([s,e,v])=>deskSegRect(s,e,y,h,deskColor(v),deskIsHand(t)?deskHandLabel(deskHandKey(v)):DESK_LABELS[v]||v)).join(''),
 category:(t,y,h)=>(t.segs||[]).filter(([s,e])=>deskIn(s,e)).map(([s,e,v,detail])=>deskSegRect(s,e,y,h,deskColor(deskIsHand(t)?deskHandKey(v):v),(deskIsHand(t)?deskHandLabel(deskHandKey(v)):v)+(detail?' '+detail:''))).join(''),
 density:(t,y,h)=>{
  const w=deskX(DESK.view[0]+t.step)-deskX(DESK.view[0]),top=Math.max(1,...t.series[0].values.map((_,i)=>t.series.reduce((a,s)=>a+(s.values[i]||0),0)))
  return `<line x1="${DESK.x0}" x2="${DESK.x1}" y1="${y+h+.5}" y2="${y+h+.5}" class="dg"/>`+t.series[0].values.map((_,i)=>{
   const m=DESK.start+i*t.step
   if(!deskIn(m,m+t.step))return''
   let acc=0
   return t.series.map(s=>{const n=s.values[i]||0;if(!n)return'';const bh=Math.max(2,n/top*h);acc+=bh;return `<rect x="${deskX(m)+.5}" y="${y+h-acc}" width="${Math.max(1,w-1)}" height="${bh}" fill="${deskColor(s.key)}"><title>${hm(m)}〜 ${escapeText(s.label)} ${n}回</title></rect>`}).join('')
  }).join('')
 },
 marks:(t,y,h)=>t.marks.filter(([m])=>deskIn(m,m+.1)).map(([m,label])=>`<circle cx="${deskX(m)}" cy="${y+h/2}" r="5" fill="${deskColor(t.key)}" stroke="#181c21" stroke-width="1.5">${deskTitle(m,m,label)}</circle>`).join('')
}
deskKinds.hand=deskKinds.category
const deskRowH={state:16,category:28,hand:20,density:34,marks:14}
const deskRowLabel=t=>deskIsHand(t)?'手元':deskIsDoing(t)?'行動':t.label
function deskHalf(tracks,sleep,blocks,sel,[v0,v1]){
 DESK.view=[v0,v1]
 let y=22
 const rows=tracks.map(t=>{const h=deskIsHand(t)?deskRowH.hand:deskRowH[t.kind],svg=`<text x="0" y="${y+h/2+4.5}" class="dl">${escapeText(deskRowLabel(t))}</text>`+deskKinds[t.kind](t,y,h);y+=h+8;return svg}).join('')
 const hours=[];for(let m=v0;m<=v1;m+=60)hours.push(m)
 const ticks=hours.map(m=>`<line x1="${deskX(m)}" x2="${deskX(m)}" y1="16" y2="${y-5}" class="${m%180===0?'dg dg3':'dg'}"/><text x="${Math.min(DESK.x1-6,Math.max(DESK.x0+6,deskX(m)))}" y="12" class="dt">${Math.floor(m/60)%24}</text>`).join('')
 const pin=(m,color,label)=>m==null||m<v0||m>v1?'':`<path d="M${deskX(m)} ${y-3}l-5 8h10z" fill="${color}"/><text x="${Math.min(DESK.x1-18,Math.max(DESK.x0+18,deskX(m)))}" y="${y+19}" class="dt dp">${label}</text>`
 const sun=pin(sleep.wake,'#ffdd77','起 '+hm(sleep.wake))
 const moon=pin(sleep.bed,'#b9a8ff','寝 '+hm(sleep.bed))
 const pinned=(sleep.wake!=null&&sleep.wake>=v0&&sleep.wake<=v1)||(sleep.bed!=null&&sleep.bed>=v0&&sleep.bed<=v1)
 const night=[sleep.wake!=null&&sleep.wake>v0?[v0,sleep.wake]:null,sleep.bed!=null&&sleep.bed<v1?[sleep.bed,v1]:null].filter(Boolean).filter(([s,e])=>deskIn(s,e)).map(([s,e])=>`<rect x="${deskX(s)}" y="16" width="${deskX(e)-deskX(s)}" height="${y-20}" class="dn"/>`).join('')
 const hit=blocks.map((b,i)=>deskIn(b.s,b.e)?`<rect x="${deskX(b.s)}" y="16" width="${Math.max(5,deskX(b.e)-deskX(b.s))}" height="${y-20}" class="dh${i===sel?' on':''}" data-desk-block="${i}"/>`:'').join('')
 const H=y+(pinned?24:2)
 DESK.view=[DESK.start,DESK.end]
 return `<svg class="deskLine" viewBox="0 0 360 ${H}" role="img" aria-label="${hm(v0)}から${hm(v1)}までの行動">${night}${ticks}${rows}${sun}${moon}${hit}</svg>`
}
function deskTimeline(p,sleep,habits,sel){
 const tracks=[deskDoingTrack(p),...(p?.tracks||[]).filter(t=>!deskIsDoing(t)),habits].filter(t=>t&&deskKinds[t.kind])
 return DESK.halves.map(([a,b],i)=>`<div class="deskHalf"><span class="sub">${i?'午後':'午前'} ${hm(a)}〜${b>=1440?'翌':''}${hm(b)}</span>${deskHalf(tracks,sleep,p?.blocks||[],sel,[a,b])}</div>`).join('')
}
function deskLegend(p,habits){
 const seen=new Map()
 for(const t of [deskDoingTrack(p),...(p?.tracks||[]).filter(t=>!deskIsDoing(t))].filter(Boolean)){
  if(deskIsDoing(t))(t.segs||[]).forEach(([,,v])=>v!=='不明'&&seen.set(v,v))
  else if(deskIsHand(t))(t.segs||[]).forEach(([,,v])=>{const k=deskHandKey(v);if(k!=='unknown'&&k!=='none')seen.set(k,deskHandLabel(k))})
  else if(t.kind==='category')(t.segs||[]).forEach(([,,v])=>v!=='操作なし'&&seen.set(v,v))
  else if(t.kind==='density')t.series.slice(1).forEach(s=>seen.set(s.key,s.short||s.label))
 }
 if(habits)seen.set('habit','習慣')
 return `<div class="deskKeys">${[...seen].map(([k,l])=>`<span><i style="background:${deskColor(k)}"></i>${escapeText(l)}</span>`).join('')}</div>`
}
// 手元・ページ名の読み取り（書き出し側の形が決まっていないので、いくつかの形を受ける）
function deskPairs(x){
 if(!x)return[]
 if(typeof x==='string')return[[x,null]]
 if(Array.isArray(x))return x.map(r=>typeof r==='string'?[r,null]:Array.isArray(r)?[r[0],r[1]??null]:r&&typeof r==='object'?[r.key??r.activity??r.label,r.min??r.m??r.minutes??r.value??null]:null).filter(r=>r&&r[0]!=null)
 if(typeof x==='object')return Object.entries(x).map(([k,v])=>[k,v])
 return[]
}
function deskHandOf(b,handTrack){
 let pairs=deskPairs(b.hand??b.hands)
 if(!pairs.length&&handTrack){
  const c=new Map()
  for(const [s,e,v] of handTrack.segs||[]){const o=Math.min(e,b.e)-Math.max(s,b.s);if(o>0)c.set(v,(c.get(v)||0)+o)}
  pairs=[...c]
 }
 return pairs.map(([k,m])=>[deskHandKey(String(k)),m==null?null:Math.round(deskNum(m))]).filter(([k,m])=>k!=='unknown'&&k!=='none'&&m!==0).sort((a,b)=>(b[1]||0)-(a[1]||0))
}
const deskNorm=s=>String(s||'').toLowerCase().replace(/\.exe$/,'').replace(/[\s・]/g,'')
function deskTitlesOf(b){
 const out=[],push=(app,t,m)=>{if(t!=null&&String(t).trim())out.push({app:app||'',t:String(t).trim(),m:m==null?null:Math.round(deskNum(m))})}
 for(const a of b.apps||[])if(Array.isArray(a)&&Array.isArray(a[2]))a[2].forEach(x=>Array.isArray(x)?push(a[0],x[0],x[1]):x&&typeof x==='object'?push(a[0],x.title??x.t??x.name,x.min??x.m??x.minutes):push(a[0],x))
 for(const x of [...(b.titles||[]),...(b.pages||[])]){
  if(typeof x==='string')push('',x)
  else if(Array.isArray(x))x.length>=3?push(x[0],x[1],x[2]):push('',x[0],x[1])
  else if(x&&typeof x==='object')push(x.app,x.title??x.t??x.name,x.min??x.m??x.minutes)
 }
 return out
}
const deskCut=(s,n=48)=>s.length>n?s.slice(0,n-1)+'…':s
const deskPage=x=>`<li><span>${escapeText(deskCut(x.t))}</span>${x.m?`<small>${duration(x.m)}</small>`:''}</li>`
function deskPages(list){
 const top=list.slice(0,5)
 return `<ul class="deskPages">${top.map(deskPage).join('')}${list.length>top.length?`<li class="sub">ほか ${list.length-top.length} 件</li>`:''}</ul>`
}
const deskStat=s=>`<span class="deskStat"><small>${escapeText(s.label)}</small><b>${s.fmt==='min'?duration(s.value):escapeText(s.value)+(s.unit||'')}</b></span>`
function deskRow(b,i,sel){
 const hand=b.handList||[]
 const note=hand.find(([k,m])=>k!=='keyboard'&&k!=='mouse'&&k!=='other'&&(m==null?hand[0][0]===k:m>=(b.e-b.s)*.25))
 const tags=[note?deskHandLabel(note[0]).replace('・紙',''):'',b.voice?`声 ${b.voice}`:'',b.ai?`AI ${b.ai}`:''].filter(Boolean).map(t=>`<em>${escapeText(t)}</em>`).join('')
 const titles=deskTitlesOf(b),used=new Set()
 const apps=(b.apps||[]).map(a=>{
  const mine=titles.filter((x,k)=>!used.has(k)&&x.app&&deskNorm(x.app)===deskNorm(a[0])&&used.add(k))
  return `<div class="deskApp"><p class="sub"><b>${escapeText(a[0])}</b> ${duration(a[1])}</p>${mine.length?deskPages(mine):''}</div>`
 }).join('')
 const loose=titles.filter((_,k)=>!used.has(k)).map(x=>x.app?{...x,t:x.app+'　'+x.t}:x)
 const doing=deskPairs(b.doing).map(([k,m])=>[String(k),m==null?null:Math.round(deskNum(m))]).filter(([k,m])=>k!=='不明'&&m!==0)
 const doingHtml=doing.length?`<p class="deskHand"><span class="sub">行動</span>${doing.map(([k,m])=>`<span><i style="background:${deskColor(k)}"></i>${escapeText(k)}${m?' '+duration(m):''}</span>`).join('')}</p>`:''
 const handHtml=hand.length?`<p class="deskHand"><span class="sub">手元</span>${hand.map(([k,m])=>`<span><i style="background:${deskColor(k)}"></i>${escapeText(deskHandLabel(k))}${m?' '+duration(m):''}</span>`).join('')}</p>`:''
 const more=[...(b.lines||[]).map(l=>`<p>${escapeText(l)}</p>`),doingHtml,apps,loose.length?`<div class="deskApp"><p class="sub"><b>見ていた画面</b></p>${deskPages(loose)}</div>`:'',handHtml,(b.habits||[]).length?`<p class="sub">習慣 ${b.habits.map(escapeText).join('・')}</p>`:''].join('')
 return `<details class="deskRow${b.kind==='離席'?' off':''}" data-desk-row="${i}"${i===sel?' open':''}><summary><i style="background:${deskColor(b.kind)}"></i><span class="num">${hm(b.s)}–${hm(b.e)}</span><b>${escapeText(b.title)}</b>${tags}</summary>${more||'<p class="sub">詳しい記録はありません</p>'}</details>`
}
function deskBlocks(list,sel){
 if(!list.length)return '<p class="sub">区間の記録はまだありません</p>'
 // 画面に出すのは在席中の区間だけ（長い順に maxRows 件、並びは時刻順）。離席と短い区間は最後の1行に畳む。
 const keep=new Set(list.filter(b=>b.kind!=='離席').sort((a,b)=>(b.e-b.s)-(a.e-a.s)).slice(0,DESK.maxRows).map(b=>b.i))
 const shown=list.filter(b=>keep.has(b.i)),rest=list.filter(b=>!keep.has(b.i))
 const away=rest.filter(b=>b.kind==='離席').length,other=rest.length-away
 const label=[away?`離席 ${away} 件`:'',other?`短い区間 ${other} 件`:''].filter(Boolean).join('・')
 return shown.map(b=>deskRow(b,b.i,sel)).join('')+(rest.length?`<details class="deskMore"><summary>${label}を開く</summary>${rest.map(b=>deskRow(b,b.i,sel)).join('')}</details>`:'')
}
// 1日の内訳（ドーナツ）。entries は [キー, 表示名, 分]。
function deskDonut(title,entries,center){
 entries=entries.filter(([,,m])=>m>0).sort((a,b)=>b[2]-a[2])
 const total=entries.reduce((a,[,,m])=>a+m,0)
 if(!total)return''
 const R=43,C=2*Math.PI*R
 let off=0
 const arcs=entries.map(([k,l,m])=>{const len=m/total*C,s=`<circle r="${R}" cx="60" cy="60" fill="none" stroke="${deskColor(k)}" stroke-width="17" stroke-dasharray="${Math.max(0,len-(entries.length>1?1.2:0))} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"><title>${escapeText(l)} ${duration(m)}</title></circle>`;off+=len;return s}).join('')
 const list=entries.map(([k,l,m])=>`<li><i style="background:${deskColor(k)}"></i><span>${escapeText(l)}</span><b>${duration(m)}</b><small>${Math.round(100*m/total)}%</small></li>`).join('')
 return `<div class="deskPie"><div class="row"><b>${escapeText(title)}</b></div><div class="deskPieBody"><svg viewBox="0 0 120 120" class="deskDonut" role="img" aria-label="${escapeText(title)}">${arcs}<text x="60" y="${total>=60?50:56}" class="dc1">${escapeText(center[0])}</text>${(total>=60?[Math.floor(total/60)+"時間",total%60?total%60+"分":""]:[duration(total)]).map((t,k)=>`<text x="60" y="${(total>=60?67:74)+k*16}" class="dc2">${t}</text>`).join("")}</svg><ul class="deskPieList">${list}</ul></div></div>`
}
function deskShares(p){
 const tr=p?.tracks||[]
 const pc=tr.find(t=>t.key==='pc')||tr.find(t=>t.kind==='category'&&!deskIsHand(t)&&!deskIsDoing(t))
 const c=new Map()
 for(const [s,e,v] of pc?.segs||[])c.set(v,(c.get(v)||0)+Math.max(0,Math.min(e,DESK.end)-Math.max(s,DESK.start)))
 // 行動（手元とPCの突き合わせ）。payload.doing.minutes、無ければ行動の行の合計。不明は出さない
 let dm=deskPairs(p?.doing?.minutes).map(([k,m])=>[String(k),deskNum(m)])
 if(!dm.length){const h=new Map();for(const [s,e,v] of deskDoingTrack(p)?.segs||[])h.set(v,(h.get(v)||0)+Math.max(0,e-s));dm=[...h]}
 dm=dm.filter(([k])=>k!=='不明')
 const out=[dm.length?deskDonut('手元とPCで何をしていたか',dm.map(([k,m])=>[k,DESK_DOING_SHORT[k]||k,Math.round(m)]),['行動']):'',deskDonut('PCで何をしていたか',[...c].map(([k,m])=>[k,k,Math.round(m)]),['PC'])]
 const ht=deskHandTrack(p),ho=deskHandObj(p)
 let hand=deskPairs(ho?ho.minutes:p?.hand??p?.hands).map(([k,m])=>[deskHandKey(String(k)),deskNum(m)])
 if(!hand.length&&ht){const h=new Map();for(const [s,e,v] of ht.segs||[])h.set(deskHandKey(v),(h.get(deskHandKey(v))||0)+Math.max(0,e-s));hand=[...h]}
 hand=hand.filter(([k])=>k!=='unknown'&&k!=='none')
 if(hand.length)out.push(deskDonut('手元で何をしていたか',hand.map(([k,m])=>[k,deskHandLabel(k),Math.round(m)]),['手元']))
 return out.filter(Boolean).join('')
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
 deskLearnHand(p)
 const handTrack=deskHandTrack(p)
 deskSel=-1
 deskBlocksNow=(p?.blocks||[]).map((b,i)=>({...b,i,habits:habitMarks.filter(([m])=>m>=b.s&&m<b.e).map(([,l])=>l),handList:deskHandOf(b,handTrack)}))
 deskDayStats=stats
 const shares=p?deskShares(p):''
 return toy+card(`<div class="row"><b>行動の流れ</b><span class="sub">帯をタップで詳しく</span></div>${deskTimeline(p,sleep,habits,deskSel)}${deskLegend(p,habits)}<div class="deskStats">${stats}</div>`,'deskCard')+
 (shares?card(shares,'deskCard deskShares'):'')+
 card(`<div class="row"><b>何をしていたか</b><span class="sub">タップで詳しく</span></div>${deskBlocks(deskBlocksNow,deskSel)}<p class="sub deskNote">${notice}${p?'　声の回数は周囲の音・通話相手も含む':''}</p>`,'deskCard deskList')+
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
 // 選んでいる間は数字の段をその区間の数字に替える
 if(box)box.innerHTML=b?[{label:hm(b.s)+'〜',value:b.e-b.s,fmt:'min'},{label:'声',value:b.voice||0,unit:'回'},{label:'AIとの会話',value:b.ai||0,unit:'回'},{label:'習慣',value:b.habits.length,unit:'件'}].map(deskStat).join(''):deskDayStats
 box?.classList.toggle('pick',!!b)
 panel.querySelectorAll('.deskList').forEach(l=>l.classList.toggle('focus',!!b))
 let target=null
 panel.querySelectorAll('[data-desk-row]').forEach(r=>{
  const me=+r.dataset.deskRow===i
  if(openRow)r.open=me
  else if(!me&&r.open)r.open=false
  if(me&&openRow){r.closest('.deskMore')?.setAttribute('open','');target=r}
 })
 // 図が大きくなり一覧が画面外になるので、バーから選んだ時は開いた行まで送る
 target?.scrollIntoView?.({block:'nearest',behavior:'smooth'})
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
