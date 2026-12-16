const escapeText=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const nutrients={kcal:'熱量 kcal',protein:'タンパク質 g',fat:'脂質 g',carbs:'炭水化物 g'}
const nutrition=r=>`<div class="flex">${Object.entries(nutrients).map(([k,t])=>field(k,t,r[k],0)).join('')}</div>`
const photos=()=>sb.storage.from('checklist-meals')
extensions.food=async d=>{
 const {goal=2600,a=120}=await pref('food')
 const meals=await read(sb.from('meal_logs').select('*').eq('date',fmtDate(d)).order('at_time',{ascending:false}))
 const cards=await Promise.all(meals.map(async r=>{
 let photo=''
 if(r.photo){
 const {data}=await photos().createSignedUrl(r.photo,3600)
 photo=data?`<img alt="食事の写真" src="${escapeText(data.signedUrl)}">`:'<p>写真を取得できません</p>'
 }
 return card(`<div class="row"><b>#${escapeText(r.tag)}</b>${escapeText(r.at_time.slice(0,5))}</div>${photo}<p>${escapeText(r.note)}</p>
 <p>${r.kcal??'—'} kcal　P ${r.protein??'—'} / F ${r.fat??'—'} / C ${r.carbs??'—'} g</p>
 <details><summary>推定値を入力・修正</summary><form data-kind="meal"><input type="hidden" name="id" value="${r.id}">${nutrition(r)}<button class="primary">推定値を保存</button></form></details>`)
 }))
 return card(`<h3>エネルギー</h3>${meter(sum(meals,'kcal'),goal,'kcal')}<h3 style="margin-top:18px">タンパク質</h3>${meter(sum(meals,'protein'),a,'g')}<p class="sub">栄養はうららが写真から入力する推定値です。未入力分は合計に含みません。未入力 ${meals.filter(r=>r.kcal==null||r.protein==null).length} 件</p>`)+
 card(`<details ${meals.length?'':'open'}><summary>＋ 食事を記録</summary><form data-kind="meal">
 <div class="flex"><label>時刻<input required name="at_time" type="time" value="${new Date().toTimeString().slice(0,5)}"></label><label>タグ<select name="tag">${['朝食','昼食','夕食','間食','補食'].map(x=>`<option value="${x}">#${x}</option>`).join('')}</select></label></div>
 <label>写真<input type="file" name="file" accept="image/*"></label>
 <label>メニュー<input name="note" maxlength="500" placeholder="例　鮭おにぎり、卵焼き"></label>
 <details><summary>栄養の推定値（あとから入力可）</summary>${nutrition({})}</details>
 <button class="primary">記録する</button></form></details>`)+
 settings('food',field('goal','目標 kcal',goal)+field('a','タンパク質 g',a))+cards.join('')
}
async function saveMeal({id,file,...values}){
 for(const k in nutrients)values[k]=values[k]===''?null:Number(values[k])
 if(id)return read(sb.from('meal_logs').update(values).eq('id',id).select().single())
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
 await read(sb.from('meal_logs').insert(values))
}
