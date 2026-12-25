(()=>{
 const water=$('ur')
 const buttons=document.querySelectorAll('#people button')
 let day,request=0

 function renderCards(rows){
  return `<article><h2>💧 水の記録</h2><div class="amount"><strong>${rows.length?rows.reduce((s,r)=>s+r[1],0).toLocaleString():'—'}</strong> mL</div><div style="display:flex;gap:5px">${rows.slice().reverse().map(r=>'<span style="height:14px;border-radius:8px;background:#86d6ff;flex:'+r[1]+'"></span>').join('')}</div></article><article><h2>飲んだ時間 <span>${rows.length}回</span></h2>${rows.map(([t,v])=>'<div class="log"><span>'+t+'</span><b>'+v+' mL</b></div>').join('')||'<p>この日の記録はありません</p>'}</article>`
 }

 async function showWater(){
  const id=++request
  water.innerHTML='<div class="daybar"><button>← 前日</button><b>'+day.toLocaleDateString('ja-JP',{month:'long',day:'numeric',weekday:'short'})+'</b><button>翌日 →</button></div><div aria-live="polite">読み込み中…</div><p>Museで入力した記録を表示します</p>'
  water.querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{
   day=shiftDay(day,i?1:-1)
   showWater()
  })
  const content=water.children[1]
  try{
   const data=await read(sb.from('urara_water_logs').select('ml,created_at')
    .eq('date',fmtDate(day)).order('created_at',{ascending:false}))
   if(id!==request)return
   const time=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
   content.innerHTML=renderCards(data.map(row=>[time.format(new Date(row.created_at)),Number(row.ml)]))
  }catch(error){
   if(id!==request)return
   content.textContent=['42P01','PGRST205'].includes(error.code)?'水の記録は準備中です。':'水の記録を読み込めませんでした。'
   const retry=document.createElement('button')
   retry.textContent='再読み込み'
   retry.onclick=showWater
   content.append(retry)
  }
 }

 buttons.forEach((button,i)=>button.onclick=()=>{
  if(button.getAttribute('aria-pressed')==='true'){
   if(i)showWater()
   return
  }
  if(i)rememberView()
  buttons.forEach((b,j)=>{
   b.setAttribute('aria-pressed',i===j)
   b.setAttribute('aria-label',(j?'うらら':'れつ')+(i===j?'を表示中':'を表示'))
  })
  document.body.classList.toggle('ura',Boolean(i))
  water.hidden=!i
  if(i){
   day=new Date(viewDate)
   window.scrollTo(0,0)
   showWater()
  }else{
   request++
   water.replaceChildren()
   restorePosition()
  }
 })
 document.querySelector('nav').addEventListener('click',event=>{
  if(water.hidden)return
  event.stopImmediatePropagation()
  window.scrollTo(0,0)
  showWater()
 },true)
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&!water.hidden)showWater()
 })
})()
