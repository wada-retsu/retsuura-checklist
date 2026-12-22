const escapeText=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const nutrients={kcal:'熱量 kcal',protein:'タンパク質 g',fat:'脂質 g',carbs:'炭水化物 g'}
const nutrition=r=>`<div class="flex">${Object.entries(nutrients).map(([k,t])=>field(k,t,r[k],0)).join('')}</div>`
const yen=value=>value==null?'—':value.toLocaleString('ja-JP')+'円'
const costField=value=>`<label>食費（円・任意）<input type="number" inputmode="numeric" name="cost" min="0" max="2147483647" step="1" value="${value??''}"></label>`
const photos=()=>sb.storage.from('checklist-meals')
extensions.food=async d=>{
 const {goal=2600,a=120,fat_goal,carbs_goal}=await pref('food')
 const fat=fat_goal??Math.max(1,Math.round(goal*0.25/9))
 const carbs=carbs_goal??Math.max(1,Math.round((goal-a*4-fat*9)/4))
 const targets={kcal:goal,protein:a,fat,carbs}
 const days=range(monday(d),7)
 const rows=await read(sb.from('meal_logs').select('*').gte('date',days[0]).lte('date',days[6]).order('at_time',{ascending:false}))
 const meals=rows.filter(row=>row.date===fmtDate(d))
 const energy=days.map(date=>{
  const logged=rows.filter(row=>row.date===date&&row.kcal!=null)
  return logged.length?sum(logged,'kcal'):null
 })
 const missing=meals.filter(r=>r.cost==null).length
 const totalCost=missing===meals.length?null:sum(meals,'cost')
 const cards=await Promise.all(meals.map(async r=>{
 let photo=''
 if(r.photo){
 const {data}=await photos().createSignedUrl(r.photo,3600)
 photo=data?`<img alt="食事の写真" src="${escapeText(data.signedUrl)}">`:'<p>写真を取得できません</p>'
 }
 return card(`<div class="row"><b>${tagsOf(r).map(t=>'#'+escapeText(t)).join(' ')}</b>${escapeText(r.at_time.slice(0,5))}</div>${photo}<p>${escapeText(r.note)}</p>
 <p>${r.kcal??'—'} kcal　P ${r.protein??'—'} / F ${r.fat??'—'} / C ${r.carbs??'—'} g</p>
 <p><strong>食費　${yen(r.cost)}</strong></p>
 <details><summary>食費・推定値を入力・修正</summary><form data-kind="meal"><input type="hidden" name="id" value="${r.id}">${costField(r.cost)}${nutrition(r)}<button class="primary">保存する</button></form></details>`)
 }))
 return bannerToy(1,sum(meals,'kcal'),goal,'kcal')+weekCalendar(d,energy,'エネルギー','kcal',energy.map(n=>percent(n,goal)))+card('<details class="tagSearch"><summary>タグで検索・絞り込み</summary><section></section></details>')+
 card(`<div class="mealTotals">${Object.entries(targets).map(([key,target])=>{
 const label=key==='kcal'?'エネルギー':nutrients[key].split(' ')[0]
 return `<div><strong>${label}</strong>${meter(sum(meals,key),target,key==='kcal'?'kcal':'g')}</div>`
 }).join('')}</div><p class="sub">栄養はうららが写真から入力する推定値です。未入力分は合計に含みません。未入力 ${meals.filter(r=>Object.keys(targets).some(k=>r[k]==null)).length} 件</p>
 <div class="row"><strong>1日の食費合計　${yen(totalCost)}</strong><span class="sub">${missing?`未入力 ${missing} 件`:""}</span></div>`)+
 card(`<details ${meals.length?'':'open'}><summary>＋ 食事を記録</summary><form data-kind="meal">
 <label>時刻<input required name="at_time" type="time" value="${new Date().toTimeString().slice(0,5)}"></label>
 <input type="hidden" name="tag"><p class="sub">タグ（複数選択可）</p>
 <div class="chips">${tagList([...new Set([...mealTags,...meals.flatMap(tagsOf)])])}</div>
 <div class="newTag"><input class="customTag" aria-label="新しいタグ" maxlength="40" placeholder="新しいタグ"><button type="button" class="small addTag">＋ 追加</button></div>
 <label>写真<input type="file" name="file" accept="image/*"></label>
 <label>メニュー<input name="note" maxlength="500" placeholder="例　鮭おにぎり、卵焼き"></label>
 ${costField()}
 <details><summary>栄養の推定値（あとから入力可）</summary>${nutrition({})}</details>
 <button class="primary">記録する</button></form></details>`)+
 settings('food',field('goal','目標 kcal',goal)+field('a','タンパク質 g',a)+field('fat_goal','脂質 g',fat)+field('carbs_goal','炭水化物 g',carbs))+cards.join('')
}
async function saveMeal({id,file,...values}){
 for(const k in nutrients)values[k]=values[k]===''?null:Number(values[k])
 values.cost=values.cost===''?null:Number(values.cost)
 if(!id){
 values.date=fmtDate(viewDate)
 if(file.size){
 const bitmap=await createImageBitmap(file)
 const canvas=document.createElement('canvas'),scale=Math.min(1,1440/Math.max(bitmap.width,bitmap.height))
 canvas.width=bitmap.width*scale
 canvas.height=bitmap.height*scale
 canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
 bitmap.close()
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.84))
 values.photo=crypto.randomUUID()+'.jpg'
 await read(photos().upload(values.photo,blob,{contentType:'image/jpeg'}))
 }
 }
 const save=()=>read(id?sb.from('meal_logs').update(values).eq('id',id).select().single():sb.from('meal_logs').insert(values))
 try{return await save()}
 catch(error){
 if(!['PGRST204','42703'].includes(error.code)||!/\bcost\b/i.test(error.message))throw error
 const cost=values.cost
 delete values.cost
 await save()
 if(cost!=null)alert('食事は保存しました。食費はデータベースの更新後に再入力してください。')
 }
}
const mealTags='寝る 起きた 料理 外食 朝食 昼食 夕食 買い飯 弁当 さたくま お菓子作り うらら お菓子 実家 間食 運動 ルーティン TODO 日常 AI日記 予定 パキちゃん 補食'.split(' ')
const tagsOf=r=>r.tag.split('\n').filter(Boolean)
const chip=(tag,on=false)=>`<button type="button" class="chip" aria-pressed="${on}" data-tag="${escapeText(tag)}">#${escapeText(tag)}</button>`
const tagList=tags=>tags.map(t=>chip(t)).join('')
function addTag(form){
 const input=form.querySelector('.customTag')
 const tag=input.value.trim().replace(/^#+/,'').trim()
 if(!tag)return
 const existing=[...form.querySelectorAll('.chip')].find(b=>b.dataset.tag===tag)
 if(existing)existing.setAttribute('aria-pressed','true')
 else form.querySelector('.chips').insertAdjacentHTML('beforeend',chip(tag,true))
 input.value=''
}
panel.addEventListener('keydown',e=>{
 if(e.target.matches('.customTag')&&e.key==='Enter'&&!e.isComposing){
 e.preventDefault()
 addTag(e.target.form)
 }
})
panel.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.matches('.addTag'))addTag(b.form)
 if(b.matches('.chip'))b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true')
},true)
const selectedTags=el=>[...el.querySelectorAll('.chip[aria-pressed=true]')].map(b=>b.dataset.tag)
panel.addEventListener('submit',e=>{
 const form=e.target
 if(!form.querySelector('.customTag'))return
 addTag(form)
 const tags=selectedTags(form)
 if(!tags.length){
 e.preventDefault()
 e.stopImmediatePropagation()
 alert('タグを1つ以上選んでください')
 return
 }
 form.elements.tag.value=tags.join('\n')
},true)

// Load history only when the search is opened. Keep the daily totals independent.
panel.addEventListener('toggle',async e=>{
 const box=e.target
 if(!box.matches('.tagSearch')||!box.open||box.dataset.loaded)return
 box.dataset.loaded='1'
 const body=box.querySelector('section')
 body.textContent='読み込み中…'
 const rows=[]
 try{
 for(let i=0;;i+=500){
 const page=await read(sb.from('meal_logs').select('id,date,at_time,tag,note').order('date',{ascending:false}).order('at_time',{ascending:false}).order('id').range(i,i+499))
 if(!box.isConnected)return
 rows.push(...page)
 if(page.length<500)break
 }
 }catch{
 delete box.dataset.loaded
 body.textContent='取得できません。開き直して再試行してください。'
 return
 }
 const tags=[...new Set([...mealTags,...rows.flatMap(tagsOf)])]
 body.innerHTML=`<p class="sub">全期間 ・ 選んだタグをすべて含む記録</p><div class="chips">${tagList(tags)}</div><div class="results"></div>`
 const picker=panel.querySelector('form .chips')
 for(const t of tags.slice(mealTags.length)){
 if(![...picker.children].some(b=>b.dataset.tag===t))picker.insertAdjacentHTML('beforeend',chip(t))
 }
 let limit=20
 box.addEventListener('click',event=>{
 const b=event.target
 if(!b.matches('.chip,.more,.clearTags'))return
 if(b.matches('.clearTags'))box.querySelectorAll('.chip').forEach(c=>c.setAttribute('aria-pressed','false'))
 limit=b.matches('.more')?limit+20:20
 const chosen=selectedTags(box)
 const hits=rows.filter(r=>chosen.every(t=>tagsOf(r).includes(t)))
 body.querySelector('.results').innerHTML=chosen.length?`<div class="row"><b>${hits.length} 件</b><button class="small clearTags">解除</button></div>`+
 hits.slice(0,limit).map(r=>`<button class="hit" data-day="${r.date}">${r.date}　${r.at_time.slice(0,5)}<br>${escapeText(r.note)} <span class="sub">${escapeText(tagsOf(r).map(t=>'#'+t).join(' '))}</span></button>`).join('')+
 (hits.length>limit?'<button class="secondary more">さらに表示</button>':''):''
 })
},true)
