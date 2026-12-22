const bounded=x=>Math.min(100,Math.max(0,Math.round(x)))
function movement(r){
 if(r?.steps!=null)return bounded(r.steps/80)
 if(r?.run_km!=null||r?.walk_km!=null)return bounded((Number(r.run_km||0)+Number(r.walk_km||0))*20)
 return null
}
function percent(n,goal){
 return n==null||!(goal>0)?null:bounded(100*n/goal)
}
function dayBar(date,p){
 if(date>fmtDate(new Date()))p=null
 const label=p==null?'—':p+'%'
 return `<span class="dayBar" aria-label="達成率 ${p==null?'未記録':label}">${label}<i><i style="height:${p??0}%"></i></i></span>`
}
