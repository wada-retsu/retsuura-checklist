let scoreRequest=0
﻿const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null
const bounded=x=>Math.min(100,Math.max(0,Math.round(x)))
const tone=x=>x==null?'var(--sub)':x>=80?'var(--acc)':x>=60?'var(--warn)':'var(--bad)'
function movement(r){
 if(r?.steps!=null)return bounded(r.steps/80)
 if(r?.run_km!=null||r?.walk_km!=null)return bounded((Number(r.run_km||0)+Number(r.walk_km||0))*20)
 return null
}
function relation(days,health,records,food){
 const pairs=days.map(x=>[records.filter(r=>r.date===x),health.get(fmtDate(shiftDay(new Date(x+'T00:00:00'),1)))?.sleep_min])
 .filter(([rows,n])=>rows.length&&n!=null)
 const labels=food?[...new Set(pairs.flatMap(([rows])=>rows.flatMap(tagsOf)))].map(t=>[t,'#'+t]):SECTIONS.flatMap(s=>s.items).filter(([key])=>key!=='sleep')
 for(const [key,label] of labels){
 const groups=[[],[]]
 for(const [rows,n] of pairs)groups[+rows.some(r=>food?tagsOf(r).includes(key):r.item_key===key&&r.done)].push(n)
 if(groups.some(g=>g.length<3))continue
 const delta=Math.round(mean(groups[1])-mean(groups[0]))
 if(Math.abs(delta)>=10)return escapeText(label)+'の翌朝は睡眠が平均'+duration(Math.abs(delta))+(delta>0?'長め':'短め')+'（あり'+groups[1].length+'日・なし'+groups[0].length+'日）'
 }
 return ''
}
async function renderScores(d,k,v){
 const request=++scoreRequest
 const day=fmtDate(d),today=fmtDate(new Date()),week=range(monday(d),7)
 const month=range(new Date(d.getFullYear(),d.getMonth(),1),new Date(d.getFullYear(),d.getMonth()+1,0).getDate())
 const lookback=range(shiftDay(d,-28),28)
 const start=[month[0],week[0],lookback[0]].sort()[0]
 const end=[today,[month.at(-1),week[6]].sort().at(-1)].sort()[0]
 async function fetchRows(table,cols){
 const rows=[]
 for(let offset=0;;offset+=500){
 let q=sb.from(table).select(cols).gte('date',start).lte('date',end).order('date')
 if(table==='daily_checks')q=q.order('item_key')
 if(['water_logs','meal_logs'].includes(table))q=q.order('id')
 const page=await read(q.range(offset,offset+499))
 rows.push(...page)
 if(page.length<500)return rows
 }
 }
 const spec={habit:['daily_checks','date,item_key,done'],food:['meal_logs','date,tag,kcal,protein'],water:['water_logs','date,ml'],art:['creation_daily','date,pages_done,pages_goal']}
 const [records,healthRows,config]=await Promise.all([
 spec[k]?fetchRows(...spec[k]):[],
 ['habit','food','move','sleep'].includes(k)?fetchRows('health_daily','*').catch(()=>[]):[],
 ['food','water'].includes(k)?pref(k):{}
 ])
 if(version!==v||request!==scoreRequest)return
 const rows=k==='habit'?records.filter(row=>ALL_KEYS.includes(row.item_key)):records
 const health=new Map(healthRows.map(r=>[r.date,r]))
 const averagePulse=mean(lookback.map(x=>health.get(x)?.resting_bpm).filter(n=>n>0).map(Number))
 function score(x){
 if(x>today)return null
 const r=health.get(x),logs=rows.filter(row=>row.date===x)
 if(k==='move')return movement(r)
 if(k==='sleep')return r?.sleep_min==null?null:bounded(r.sleep_min/4.2)
 if(!logs.length)return null
 if(k==='habit')return bounded(100*logs.filter(row=>row.done).length/TOTAL)
 if(k==='water')return bounded(100*sum(logs,'ml')/(config.goal||2250))
 if(k==='art')return logs[0].pages_goal&&logs[0].pages_done!=null?bounded(100*logs[0].pages_done/logs[0].pages_goal):null
 const parts=['kcal','protein'].flatMap((field,i)=>logs.some(row=>row[field]!=null)?[bounded(100*sum(logs,field)/(i?config.a||120:config.goal||2600))]:[])
 return parts.length?Math.round(mean(parts)):null
 }
 const points=week.map(score),n=score(day)
 function comparison(values){
 const avg=mean(values.filter(x=>x!=null))
 if(avg==null)return '—'
 const diff=n-Math.round(avg)
 return Math.round(avg)+(n==null?'':' ('+(diff>0?'+':'')+diff+')')
 }
 let home=''
 if(k==='habit'){
 const r=health.get(day),prev=health.get(fmtDate(shiftDay(d,-1)))
 const components=[['睡眠',r?.sleep_min==null?null:bounded(r.sleep_min/4.2),6],['前日活動',movement(prev),2],['安静時心拍',r?.resting_bpm&&averagePulse?bounded(100-5*(r.resting_bpm-averagePulse)):null,2]].filter(a=>a[1]!=null)
 const c=components.length?bounded(sum(components.map(([,s,w])=>({p:s*w})),'p')/components.reduce((a,b)=>a+b[2],0)):null
 const tip=c==null?'同期後に表示します':c>=80?'いつものペースで始めよう':c>=60?'合間に短い休憩を取ろう':'今日は予定に余裕を持とう'
 home=`<div class="condition"><strong style="--tone:${tone(c)};--fill:${c||0}%"><span>${c??'—'}</span></strong><div><b>${day===today?'今日':'選択日'}のコンディション</b>　${tip}<br><small>${components.map(([t,s])=>t+' '+s).join(' ・ ')||'睡眠・前日活動などの記録なし'}</small></div></div>`
 }
 const label={habit:'習慣',water:'水分',move:'活動',food:'栄養',sleep:'睡眠',art:'創作'}[k]
 const basis={habit:TOTAL+'項目の達成率',water:'目標量',move:'8,000歩または距離5km',food:'熱量・たんぱく質の目標',sleep:'7時間',art:'目標ページ数'}[k]
 const note=['habit','food'].includes(k)?relation(lookback,health,rows,k==='food'):''
 $('insight').innerHTML=home+`<div class="trend"><b>${label} <em style="color:${tone(n)}">${n??'—'}</em></b><div>週平均 ${comparison(points)}<br>月平均 ${comparison(month.map(score))}</div><div class="spark">${points.map((p,i)=>`<span title="${week[i]}　${p??'—'}"><i style="height:${p==null?1:2+p*.21}px;background:${tone(p)}"></i>${'月火水木金土日'[i]}</span>`).join('')}</div></div><small>${basis} ・ 100点満点${note?'<br>'+note:''}</small>`
}
