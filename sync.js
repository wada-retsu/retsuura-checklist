const value=(x,unit='')=>x==null?'—':escapeText(x)+unit
const duration=n=>n==null?'—':(n>=60?Math.floor(n/60)+'時間':'')+(n%60||!n?n%60+'分':'')
const localTime=x=>x?new Date(x).toLocaleTimeString('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit'}):'—'
const lines=items=>items.map(([label,x])=>`<div class="histrow"><span style="flex-shrink:0">${label}</span><b style="text-align:right;white-space:pre-line">${x}</b></div>`).join('')
async function snapshot(d,k){
 const art=k==='art'
 const days=range(monday(d),7)
 let rows=[],r,notice='未同期'
 try{
 rows=await read(sb.from(art?'creation_daily':'health_daily').select('*').gte('date',days[0]).lte('date',days[6]))
 r=rows.find(row=>row.date===fmtDate(d))
 if(r)notice='最終同期 '+new Date(r.synced_at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})
 }catch{notice='取得できません。通信・追加SQLを確認してください'}
 r=r||{}
 const footer=`<p class="sub">${art?'ノルマ表 / 統合記録':'Apple Health / Muse'}　${notice}<br>— はデータなし</p><button class="secondary" data-action="retry">再読み込み</button>`
 const week=days.map(day=>rows.find(row=>row.date===day))
 if(k==='move')return bannerToy(3,r.run_km,null,'km')+weekCalendar(d,week.map(row=>row?.run_km),'ランニング','km',week.map(movement))+card(`<h3>移動距離</h3><div class="flex"><div>ランニング<br><b class="big">${value(r.run_km)}</b> km</div><div>ウォーキング<br><b class="big">${value(r.walk_km)}</b> km</div></div>`,'hero')+
 card(lines([['歩数',value(r.steps,' 歩')],['平均心拍',value(r.avg_bpm,' bpm')],['場所',value(r.location_label)]]))+footer
 if(k==='sleep')return bannerToy(4,r.sleep_min,420,'分')+weekCalendar(d,week.map(row=>{
 const n=row?.sleep_min
 return n==null?null:Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
 }),'睡眠','時:分',week.map(row=>percent(row?.sleep_min,420)))+card(`<h3>睡眠時間 • 起床日で集計</h3>${r.sleep_min==null?'<b class="big">—</b>':meter(r.sleep_min,420,'分')+(r.sleep_min<420?'<p>あと '+duration(420-r.sleep_min)+'</p>':'')}`,'hero')+
 card(`<h3>目標　22:30 〜 6:00 • 7時間で達成</h3>`+lines([['入眠',localTime(r.asleep_at)],['起床',localTime(r.woke_at)]]))+footer
 const remain=r.pages_goal!=null&&r.pages_done!=null?Math.max(0,r.pages_goal-r.pages_done):null
 const debt=r.planned_pages!=null&&r.pages_done!=null?Math.max(0,r.planned_pages-r.pages_done):null
 const pace=remain==null||r.workdays_left==null?'—':!remain?'完了':r.workdays_left?Math.ceil(100*remain/r.workdays_left)/100+' p / 日':'作業枠の再設定が必要'
 const note=await read(sb.from('checklist_days').select('manga_note').eq('date',fmtDate(d)).maybeSingle())
 return bannerToy(5,r.pages_done,r.pages_goal,"p")+weekCalendar(d,week.map(row=>row?.pages_done),"創作","p",week.map(row=>percent(row?.pages_done,row?.pages_goal)))+card(`<h3>${escapeText(r.title||'漫画の進捗')}</h3>${remain==null?'進捗 / 目標　—':meter(r.pages_done,r.pages_goal,'p')}`+
 lines([['締切',value(r.deadline)],['遅れ（借金）',value(debt,' p')],['必要ペース',pace]]))+
 card('<h3>制作スケジュール</h3>'+lines([['予定',value(r.schedule)],['作業済み',duration(r.worked_min)],['残り必要時間',duration(r.remaining_min)],['当日の枠',value(r.today_slots)],['週の枠',value(r.week_slots)]]))+
 card('<h3>習慣の漫画メモ</h3>'+escapeText(note?.manga_note||'未記入'))+footer
}
Object.assign(extensions,{move:snapshot,sleep:snapshot,art:snapshot})
