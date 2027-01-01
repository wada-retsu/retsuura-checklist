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
// 2027-01-01 夜 漫画（REPORT-desk-manga.md）: 記録側が「漫画を描いてる」（手元タブレット＋CLIP STUDIO前面＋画面変化）を行動ラベルに入れ、
//  payload.manga {label, minutes, segs} に1日の合計を持つ。第一画面の流れの上に合計を出し、流れでは3分以上の漫画の区間を他へ吸収しない
// 2027-01-01 夕 統合表示（REPORT-desk-integrated.md）: 第一画面は「その時間は何をしてたか」の1本の流れ。行動ラベル（無ければPCの分類）と離席を
//  1分ごとに並べ、10分未満のちらつきと20分未満の「在席（詳細不明）」を前後に吸収して区間にする。在席・PC・声・手元・習慣の段は「詳しい記録」に畳む
const DESK={start:300,end:1500,x0:36,x1:354,maxRows:8,halves:[[300,900],[900,1500]],view:[300,1500]}
const DESK_COLORS={present:'#c4e37a',away:'#4a5268',unknown:'#363c50','制作':'#ffbd83','AI・開発':'#86d6ff','視聴':'#ff98ae','ゲーム':'#b9a8ff','ブラウザ':'#7fd8c8','その他':'#8a93ad','操作なし':'#3a4157','離席':'#4a5268',voice:'#c4e37a',ai:'#86d6ff',habit:'#ffdd77',
 keyboard:'#a3b5ff',mouse:'#a3b5ff',paper:'#ffe9a8',memo:'#ffe9a8',tablet:'#ff9fe0',pen:'#ff9fe0',other:'#7d8599','手元なし':'#363c50',phone:'#ffb36b',laptop:'#9fe0c8',
 'ミューズとやり取り':'#86d6ff','PC作業':'#a3b5ff','動画視聴':'#ff98ae','メモ書き':'#ffe9a8','スマホ':'#ffb36b','タブレットで絵・漫画':'#ff9fe0','漫画を描いてる':'#e07bff','手元のノートPC':'#9fe0c8','手元の作業（スマホ・メモ等）':'#d9c9a3','不明':'#4a5268','在席（詳細不明）':'#66708a','記録なし':'#262b3b','その他の作業':'#8a93ad'}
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
// ---- 統合した流れ（第一画面） ----
const DESK_U='在席（詳細不明）',DESK_FLOW_MIN=10,DESK_WEAK_MIN=20,DESK_MANGA='漫画を描いてる',DESK_MANGA_MIN=3
const deskWeak=v=>v===DESK_U||v==='記録なし'
// 表示名。行動ラベルの「その他」は PC の分類の「その他」と紛れるので名前を変える。「不明」「操作なし」は在席（詳細不明）
const deskFlowName=(v,fromDoing)=>v==='不明'||v==='操作なし'?DESK_U:fromDoing&&v==='その他'?'その他の作業':v
function deskFlow(p,sleep){
 const tr=p?.tracks||[],pres=tr.find(t=>t.key==='presence'),doing=deskDoingTrack(p)
 const base=doing||tr.find(t=>t.key==='pc')||tr.find(t=>t.kind==='category'&&!deskIsHand(t))
 const from=sleep?.wake!=null&&sleep.wake>DESK.start&&sleep.wake<DESK.end?Math.floor(sleep.wake):DESK.start
 const to=sleep?.bed!=null&&sleep.bed>from&&sleep.bed<DESK.end?Math.ceil(sleep.bed):DESK.end
 const lab=new Array(Math.max(0,to-from)).fill(null)
 const put=(segs,f)=>{for(const r of Array.isArray(segs)?segs:[]){if(!Array.isArray(r))continue;const [s,e,v]=r;if(!Number.isFinite(+s)||!Number.isFinite(+e))continue;for(let m=Math.max(from,Math.round(+s));m<Math.min(to,Math.round(+e));m++)f(m-from,v)}}
 put(pres?.segs,(i,v)=>{lab[i]=v==='away'?'離席':v==='present'?DESK_U:null})
 put(base?.segs,(i,v)=>{if(v==null)return;const l=deskFlowName(String(v),!!doing);if(l===DESK_U&&lab[i]==='離席')return;lab[i]=l})
 let runs=[]
 lab.forEach((v,i)=>{const m=from+i,r=runs[runs.length-1];if(r&&r.v===v&&r.e===m)r.e++;else runs.push({s:m,e:m+1,v})})
 // 先頭と末尾の記録なしは落とし、間の記録なしは区間として持つ
 while(runs.length&&runs[0].v==null)runs.shift()
 while(runs.length&&runs[runs.length-1].v==null)runs.pop()
 runs.forEach(r=>{if(r.v==null)r.v='記録なし';r.mix=new Map([[r.v,r.e-r.s]])})
 const len=r=>r.e-r.s
 const merge=(a,b)=>{a.s=Math.min(a.s,b.s);a.e=Math.max(a.e,b.e);for(const [k,m] of b.mix)a.mix.set(k,(a.mix.get(k)||0)+m)}
 const coalesce=()=>{const o=[];for(const r of runs){const l=o[o.length-1];if(l&&l.v===r.v&&l.e===r.s)merge(l,r);else o.push(r)}runs=o}
 // 短い区間から順に、隣へ吸収する（両隣が同じなら3つをつなぐ。片方が弱い区間なら強い方へ、それ以外は長い方へ）
 const absorb=(limit,pick)=>{for(let guard=0;guard<5000;guard++){
  let best=-1
  runs.forEach((r,i)=>{if(pick(r)&&len(r)<limit&&runs.length>1&&(best<0||len(r)<len(runs[best])))best=i})
  if(best<0)return
  const r=runs[best],L=runs[best-1],R=runs[best+1]
  if(L&&R&&L.v===R.v){merge(L,r);merge(L,R);runs.splice(best,2);continue}
  const t=!L?R:!R?L:deskWeak(L.v)!==deskWeak(R.v)?(deskWeak(L.v)?R:L):len(L)>=len(R)?L:R
  merge(t,r);runs.splice(best,1);coalesce()
 }}
 coalesce()
 absorb(DESK_WEAK_MIN,r=>deskWeak(r.v))
 absorb(DESK_FLOW_MIN,r=>r.v!==DESK_MANGA||len(r)<DESK_MANGA_MIN)   // 漫画は3分以上あれば区間として残す
 // 吸収の結果、中身の多い方が主役になるように揃える（弱い区間のラベルは主役にしない）
 // 漫画の区間は、中の漫画が3分以上あれば他のラベルに付け替えない（描いてた時間を流れから消さない）
 for(const r of runs){if(r.v===DESK_MANGA&&(r.mix.get(DESK_MANGA)||0)>=DESK_MANGA_MIN)continue;const top=[...r.mix].filter(([k])=>!deskWeak(k)).sort((a,b)=>b[1]-a[1])[0];if(top&&top[1]>(deskWeak(r.v)?0:r.mix.get(r.v)||0))r.v=top[0]}
 coalesce()
 return runs
}
// 区間に重なる在席区間（blocks）から、アプリ・画面・声・AI・習慣を重なりの割合で拾う
function deskSpanInfo(sp,p,habitMarks,handTrack){
 const apps=new Map(),pages=[],hand=new Map()
 for(const b of p?.blocks||[]){
  const o=Math.min(b.e,sp.e)-Math.max(b.s,sp.s);if(o<=0||!(b.e>b.s))continue
  const f=o/(b.e-b.s)
  for(const a of b.apps||[])if(Array.isArray(a)&&a[0]!=null)apps.set(String(a[0]),(apps.get(String(a[0]))||0)+deskNum(a[1])*f)
  if(f>=.3)pages.push(...deskTitlesOf(b))
 }
 for(const [s,e,v] of handTrack?.segs||[]){const o=Math.min(e,sp.e)-Math.max(s,sp.s);if(o>0){const k=deskHandKey(String(v));if(k!=='unknown'&&k!=='none')hand.set(k,(hand.get(k)||0)+o)}}
 const vt=(p?.tracks||[]).find(t=>t.kind==='density'&&Array.isArray(t.series)),cnt=[0,0]
 if(vt&&vt.step>0)vt.series.slice(0,2).forEach((se,j)=>(se.values||[]).forEach((n,i)=>{const m=DESK.start+i*vt.step;if(m>=sp.s&&m<sp.e)cnt[j]+=deskNum(n)}))
 const seen=new Set()
 return {apps:[...apps].map(([a,m])=>[a,Math.round(m)]).filter(([,m])=>m>0).sort((a,b)=>b[1]-a[1]),
  pages:pages.filter(x=>{const k=x.app+'|'+x.t;if(seen.has(k))return false;seen.add(k);return true}),
  hand:[...hand].map(([k,m])=>[k,Math.round(m)]).filter(([,m])=>m>0).sort((a,b)=>b[1]-a[1]),
  voice:cnt[0],ai:cnt[1],habits:habitMarks.filter(([m])=>m>=sp.s&&m<sp.e).map(([,l])=>l)}
}
function deskFlowLane(spans,sel,[v0,v1]){
 DESK.view=[v0,v1]
 const y=20,h=44
 const hours=[];for(let m=v0;m<=v1;m+=60)hours.push(m)
 const ticks=hours.map(m=>`<line x1="${deskX(m)}" x2="${deskX(m)}" y1="15" y2="${y+h+3}" class="${m%180===0?'dg dg3':'dg'}"/><text x="${Math.min(DESK.x1-6,Math.max(DESK.x0+6,deskX(m)))}" y="12" class="dt">${Math.floor(m/60)%24}</text>`).join('')
 const bars=spans.map((sp,i)=>deskIn(sp.s,sp.e)?`<rect x="${deskX(sp.s)}" y="${y}" width="${Math.max(1.5,deskX(sp.e)-deskX(sp.s)-.8)}" height="${h}" rx="4" fill="${deskColor(sp.v)}" class="ds${i===sel?' on':''}${sp.v==='記録なし'?' none':''}" data-desk-span="${i}">${deskTitle(sp.s,sp.e,sp.v)}</rect>`:'').join('')
 DESK.view=[DESK.start,DESK.end]
 return `<svg class="deskLine deskFlowLane" viewBox="0 0 360 ${y+h+6}" role="img" aria-label="${hm(v0)}から${hm(v1)}までの行動">${ticks}${bars}</svg>`
}
const deskMixOf=sp=>[...sp.mix].filter(([k,m])=>k!==sp.v&&!deskWeak(k)&&m>=5).sort((a,b)=>b[1]-a[1])
function deskSpanRow(sp,i,sel,info){
 // アプリ名は在席区間（blocks）単位の集計なので、3割以上を占めるものを2つまで並べる
 const at=info.apps.reduce((a,[,m])=>a+m,0),top=info.apps.filter(([,m])=>m>=at*.3).slice(0,2).map(([a])=>a)
 const pc=sp.v==='PC作業'&&top.length?`（${top.join('・')}）`:''
 const mix=deskMixOf(sp)
 const sub=mix.length?'ほか '+mix.slice(0,2).map(([k,m])=>(DESK_DOING_SHORT[k]||k)+' '+duration(m)).join('・'):''
 const bar=[...sp.mix].filter(([,m])=>m>0).sort((a,b)=>b[1]-a[1])
 const tot=bar.reduce((a,[,m])=>a+m,0)||1
 const mixHtml=bar.length>1?`<div class="deskMixBar">${bar.map(([k,m])=>`<i style="width:${(100*m/tot).toFixed(1)}%;background:${deskColor(k)}"></i>`).join('')}</div><p class="deskHand">${bar.map(([k,m])=>`<span><i style="background:${deskColor(k)}"></i>${escapeText(k)} ${duration(m)}</span>`).join('')}</p>`:''
 const facts=[info.voice?`声 ${info.voice}回`:'',info.ai?`AIとの会話 ${info.ai}回`:'',info.habits.length?'習慣 '+info.habits.join('・'):''].filter(Boolean)
 const apps=info.apps.slice(0,4).map(([a,m])=>`<span>${escapeText(a)} ${duration(m)}</span>`).join('')
 const handHtml=info.hand.length?`<p class="deskHand"><span class="sub">手元</span>${info.hand.map(([k,m])=>`<span><i style="background:${deskColor(k)}"></i>${escapeText(deskHandLabel(k))} ${duration(m)}</span>`).join('')}</p>`:''
 const more=[mixHtml,facts.length?`<p class="sub">${facts.map(escapeText).join('　')}</p>`:'',apps?`<p class="deskHand"><span class="sub">PC</span>${apps}</p>`:'',info.pages.length?`<div class="deskApp"><p class="sub"><b>見ていた画面</b></p>${deskPages(info.pages)}</div>`:'',handHtml].join('')
 return `<details class="deskSpan${sp.v==='離席'||sp.v==='記録なし'?' off':''}" data-desk-span-row="${i}"${i===sel?' open':''}><summary><i style="background:${deskColor(sp.v)}"></i><span class="num">${hm(sp.s)}–${hm(sp.e)}</span><span class="deskSpanT"><b>${escapeText(sp.v+pc)}</b>${sub?`<small>${escapeText(sub)}</small>`:''}</span><span class="deskSpanD">${duration(sp.e-sp.s)}</span></summary>${more||'<p class="sub">詳しい記録はありません</p>'}</details>`
}
// 統合した流れの合計（ラベルごと）。記録なしは数えない
const deskFlowTotals=spans=>{const c=new Map();for(const sp of spans)if(sp.v!=='記録なし')c.set(sp.v,(c.get(sp.v)||0)+sp.e-sp.s);return [...c].sort((a,b)=>b[1]-a[1])}
// 漫画を描いてた合計（記録側が30秒ごとの行で数えた分）。payload.manga が無い古い日は doing.minutes から。どちらも無ければ出さない
function deskMangaOf(p){
 const m=p?.manga,mins=m&&typeof m==='object'?m.minutes:p?.doing?.minutes?.[DESK_MANGA]
 if(mins==null||!Number.isFinite(+mins))return null
 const segs=(Array.isArray(m?.segs)?m.segs:(deskDoingTrack(p)?.segs||[]).filter(r=>Array.isArray(r)&&r[2]===DESK_MANGA)).filter(r=>Array.isArray(r)&&Number.isFinite(+r[0])&&Number.isFinite(+r[1])&&+r[1]>+r[0])
 return {min:Math.round(+mins),segs:segs.map(([s,e])=>[+s,+e])}
}
function deskMangaLine(mg){
 if(!mg)return''
 const main=mg.segs.reduce((a,r)=>!a||r[1]-r[0]>a[1]-a[0]?r:a,null)
 const when=main?hm(main[0])+'–'+hm(main[1])+(mg.segs.length>1?' ほか'+(mg.segs.length-1)+'回':''):''
 return `<div class="deskManga${mg.min?'':' zero'}"><i style="background:${deskColor(DESK_MANGA)}"></i><span>漫画</span><b>${mg.min?duration(mg.min):'なし'}</b>${when&&mg.min?`<small>${when}</small>`:''}<p>手元タブレット＋クリスタ＋画面の動きがそろった時間</p></div>`
}
function deskFlowCard(spans,infos,sel,mg){
 if(!spans.length)return '<div class="row"><b>その時間は何をしてたか</b></div>'+deskMangaLine(mg)+'<p class="sub">この日の行動の記録はまだありません</p>'
 const tot=deskFlowTotals(spans)
 const keys=`<div class="deskKeys deskFlowKeys">${tot.map(([k,m])=>`<span><i style="background:${deskColor(k)}"></i>${escapeText(k)}<small>${duration(m)}</small></span>`).join('')}</div>`
 const lanes=DESK.halves.filter(([a,b])=>spans.some(sp=>sp.e>a&&sp.s<b)).map(([a,b])=>`<div class="deskHalf"><span class="sub">${a<900?'午前':'午後'} ${hm(a)}〜${b>=1440?'翌':''}${hm(b)}</span>${deskFlowLane(spans,sel,[a,b])}</div>`).join('')
 return `<div class="row"><b>その時間は何をしてたか</b><span class="sub">帯・行をタップで詳しく</span></div>${deskMangaLine(mg)}${lanes}${keys}<div class="deskSpans">${spans.map((sp,i)=>deskSpanRow(sp,i,sel,infos[i])).join('')}</div>`
}
// ドーナツの一覧は幅が狭いので短い名前で出す（図の帯・凡例・区間は元の名前）
const DESK_DOING_SHORT={'ミューズとやり取り':'ミューズ','タブレットで絵・漫画':'絵・漫画','漫画を描いてる':'漫画','手元の作業（スマホ・メモ等）':'手元の作業','手元のノートPC':'ノートPC'}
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
 const tracks=[...(p?.tracks||[]).filter(t=>!deskIsDoing(t)),habits].filter(t=>t&&deskKinds[t.kind])
 return DESK.halves.map(([a,b],i)=>`<div class="deskHalf"><span class="sub">${i?'午後':'午前'} ${hm(a)}〜${b>=1440?'翌':''}${hm(b)}</span>${deskHalf(tracks,sleep,p?.blocks||[],sel,[a,b])}</div>`).join('')
}
function deskLegend(p,habits){
 const seen=new Map()
 for(const t of (p?.tracks||[]).filter(t=>!deskIsDoing(t))){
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
 const out=[deskDonut('PCで何をしていたか',[...c].map(([k,m])=>[k,k,Math.round(m)]),['PC'])]
 const ht=deskHandTrack(p),ho=deskHandObj(p)
 let hand=deskPairs(ho?ho.minutes:p?.hand??p?.hands).map(([k,m])=>[deskHandKey(String(k)),deskNum(m)])
 if(!hand.length&&ht){const h=new Map();for(const [s,e,v] of ht.segs||[])h.set(deskHandKey(v),(h.get(deskHandKey(v))||0)+Math.max(0,e-s));hand=[...h]}
 hand=hand.filter(([k])=>k!=='unknown'&&k!=='none')
 if(hand.length)out.push(deskDonut('手元で何をしていたか',hand.map(([k,m])=>[k,deskHandLabel(k),Math.round(m)]),['手元']))
 return out.filter(Boolean).join('')
}
let deskSel=-1,deskBlocksNow=[],deskDayStats='',deskSpanSel=-1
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
 // 第一画面: 統合した流れ → 1日の内訳。生データの段は「詳しい記録」に畳む
 const spans=p?deskFlow(p,sleep):[]
 deskSpanSel=-1
 const infos=spans.map(sp=>deskSpanInfo(sp,p,habitMarks,handTrack))
 const tot=deskFlowTotals(spans)
 const pie=tot.length?deskDonut('1日の内訳',tot.map(([k,m])=>[k,DESK_DOING_SHORT[k]||k,m]),['合計']):''
 const raw=p?`<details class="deskRaw"><summary><b>詳しい記録</b><span class="sub">在席・PC・声・手元・習慣</span></summary>
 <div class="deskRawIn"><div class="row"><b>記録の段</b><span class="sub">帯をタップで詳しく</span></div>${deskTimeline(p,sleep,habits,deskSel)}${deskLegend(p,habits)}<div class="deskStats">${stats}</div>
 ${shares?`<div class="deskShares">${shares}</div>`:''}
 <div class="deskList"><div class="row"><b>在席の切れ目ごと</b><span class="sub">タップで詳しく</span></div>${deskBlocks(deskBlocksNow,deskSel)}</div></div></details>`:''
 return toy+card(deskFlowCard(spans,infos,deskSpanSel,p?deskMangaOf(p):null)+`<p class="sub deskNote">${notice}</p>`,'deskCard deskFlow')+
 (pie?card(pie+'<p class="sub deskNote">上の区間の行動で数えた合計。10分未満の切り替わりは前後の区間に含む。声の回数は周囲の音・通話相手も含む</p>','deskCard deskShares deskMain'):'')+
 (raw?card(raw,'deskCard'):'')+
 (p?.transcripts?.length?card('<details><summary>発話ログ（0〜24時） '+p.transcripts.length+'件</summary>'+
 p.transcripts.map(r=>'<p style="white-space:pre-wrap;overflow-wrap:anywhere">'+escapeText(r.time.slice(11,19))+' '+escapeText(({heard:'声',wake:'呼びかけ',ack:'応答',reply:'AI'})[r.event]||r.event)+'　'+escapeText(r.text||r.reply||r.request||r.word)+'</p>').join('')+'</details>','deskCard'):'')
}
// 時間帯バーをタップ → その区間の行を開く（他は閉じる）。行を開いた時はバー側も強調する。
panel.addEventListener('click',e=>{
 const span=e.target.closest('[data-desk-span]')
 if(span)return deskSpanPick(+span.dataset.deskSpan,true)
 const hit=e.target.closest('[data-desk-block]')
 if(!hit)return
 deskPick(+hit.dataset.deskBlock,true)
})
panel.addEventListener('toggle',e=>{
 const sr=e.target.closest?.('[data-desk-span-row]')
 if(sr){if(sr.open)deskSpanPick(+sr.dataset.deskSpanRow,false);else if(!panel.querySelector('[data-desk-span-row][open]'))deskSpanPick(-1,false);return}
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
function deskSpanPick(i,openRow){
 deskSpanSel=i
 panel.querySelectorAll('[data-desk-span]').forEach(r=>r.classList.toggle('on',+r.dataset.deskSpan===i))
 let target=null
 panel.querySelectorAll('[data-desk-span-row]').forEach(r=>{
  const me=+r.dataset.deskSpanRow===i
  if(openRow)r.open=me
  else if(!me&&r.open)r.open=false
  if(me&&openRow)target=r
 })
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
