
'use strict';
/* Life Tracker v4: works with the existing localStorage schema and cloud sync */
/* Split sports into strength and pilates. Preserve legacy sport data as historical archive. */
const oldSport=CATS.find(c=>c.id==='sport');
if(oldSport)oldSport.name='Спорт · архив';
const NEW_SPORT_ITEMS=['Ноги, ягодицы','Руки, спина','Всё тело (ТБС)'];
if(!CATS.some(c=>c.id==='sport_strength'))CATS.splice(1,0,
 {id:'sport_strength',name:'Спорт / Силовая',unit:'тренировочных дней',symbol:'◆',items:[...NEW_SPORT_ITEMS]},
 {id:'sport_pilates',name:'Спорт / Пилатес',unit:'тренировочных дней',symbol:'◈',items:[...NEW_SPORT_ITEMS]});
const LT_VISIBLE_CATS=()=>CATS.filter(c=>c.id!=='sport');
const LT_ANALYTIC_CATS=()=>CATS.filter(c=>c.id!=='sport'||Object.entries(state.data).some(([d,x])=>Array.isArray(x?.sport)&&x.sport.length>0));
const LT = {cat: 'sport_strength', dialog:null};
const LT_CATALOG='__lt_catalog',LT_PLANS='__lt_schedules';
const LT_WEEK=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const LT_ESC=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function ltCatalog(){
 const stored=state.goals[LT_CATALOG];
 const result={};
 CATS.forEach(cat=>{
   const prev=Array.isArray(stored?.[cat.id])?stored[cat.id]:[];
   result[cat.id]=cat.items.map((name,i)=>({name:typeof prev[i]?.name==='string'?prev[i].name:name,active:prev[i]?.active!==false}));
   for(let i=cat.items.length;i<prev.length;i++){
     if(typeof prev[i]?.name==='string')result[cat.id].push({name:prev[i].name,active:prev[i].active!==false});
   }
 });
 return result;
}
function ltPlans(){return Array.isArray(state.goals[LT_PLANS])?state.goals[LT_PLANS]:[]}
function ltCommitCatalog(next){
 state.goals[LT_CATALOG]=next;save();queueSyncGoal(LT_CATALOG);render();
}
function ltCommitPlans(next){
 state.goals[LT_PLANS]=next;save();queueSyncGoal(LT_PLANS);render();
}
function ltSelectedCategory(){return LT_VISIBLE_CATS().find(c=>c.id===LT.cat)||LT_VISIBLE_CATS()[0]}
function ltDate(d){return new Date(d+'T12:00:00')}
function ltOffset(d,n){const a=ltDate(d);a.setDate(a.getDate()+n);return iso(a)}
function ltWeekStart(d){const a=ltDate(d);a.setDate(a.getDate()-(a.getDay()+6)%7);return iso(a)}
function ltWeekday(d){return (ltDate(d).getDay()+6)%7}
function ltDone(date,cat,item){return selections(date,cat).includes(item)}
function ltActive(date){return CATS.some(c=>selections(date,c.id).length>0)}
function ltPlanIsDue(p,date){
 if(!p||typeof p!=='object'||!p.start||!p.category)return false;
 if(Array.isArray(p.days)&&p.days.length){
   return date>=p.start&&(!p.end||date<=p.end)&&p.days.includes(ltWeekday(date));
 }
 return date===p.start;
}
function ltPlansFor(date){
 const cat=ltCatalog();
 return ltPlans().filter(p=>ltPlanIsDue(p,date)&&cat[p.category]?.[p.item]?.active).sort((a,b)=>a.category.localeCompare(b.category));
}
function ltMonthDays(){
 const d=new Date(state.year,state.month+1,0);return d.getDate();
}
function ltChangeDate(d){state.day=d;const x=ltDate(d);state.year=x.getFullYear();state.month=x.getMonth();render();}
function ltWeekMarkup(){
 const start=ltWeekStart(state.day);
 return '<div class="lt-week">'+LT_WEEK.map((wd,i)=>{
  const d=ltOffset(start,i),active=ltActive(d),current=d===state.day;
  return '<button type="button" data-lt-day="'+d+'" class="'+(current?'sel':'')+'"><small>'+wd+'</small><strong>'+Number(d.slice(-2))+'</strong>'+(active?'<i></i>':'')+'</button>';
 }).join('')+'</div>';
}
function ltHeading(){
 return '<header class="lt-head"><div><div class="lt-eyebrow">ЛИЧНЫЙ ТРЕКЕР</div><h1>Life Tracker<span class="lt-peach">.</span></h1></div><button type="button" class="lt-secondary" id="lt-today">Сегодня</button></header>';
}
function ltMonthControls(){
 return '<div class="lt-month-row"><b class="lt-strong">'+new Date(state.year,state.month,1).toLocaleDateString('ru-RU',{month:'long',year:'numeric'})+'</b><div class="lt-arrows"><button type="button" class="lt-navbtn" data-month="-1" aria-label="Предыдущий месяц">‹</button><button type="button" class="lt-navbtn" data-month="1" aria-label="Следующий месяц">›</button></div></div>';
}
function ltCategoryPills(){
 const catalog=ltCatalog();
 return '<div class="lt-pills">'+LT_VISIBLE_CATS().map(c=>{
  const active=catalog[c.id].filter(a=>a.active).length,checked=selections(state.day,c.id).length;
  return '<button type="button" class="lt-pill '+(LT.cat===c.id?'sel':'')+'" data-lt-cat="'+c.id+'"><b>'+c.symbol+' '+c.name+'</b><span>'+checked+' из '+active+' сегодня</span></button>';
 }).join('')+'</div>';
}
function ltChecklist(){
 const cat=ltSelectedCategory(), all=ltCatalog()[cat.id];
 const rows=all.map((item,i)=>!item.active?'':'<div class="lt-task"><label><input type="checkbox" data-cat="'+cat.id+'" data-item="'+i+'" data-date="'+state.day+'" '+(ltDone(state.day,cat.id,i)?'checked':'')+'><span class="task-name">'+LT_ESC(item.name)+'</span></label><button type="button" class="lt-icon" data-lt-edit-activity="'+cat.id+':'+i+'" aria-label="Редактировать">✎</button></div>').join('');
 return '<section class="lt-card"><div class="lt-title"><h2>'+cat.name+'</h2><button type="button" class="lt-secondary" id="lt-new-activity">+ Активность</button></div>'+(rows||'<div class="lt-empty">Активностей пока нет. Добавь первую.</div>')+'</section>';
}
function ltPlanGrid(){
 const start=ltWeekStart(state.day),catalog=ltCatalog();
 return '<div class="lt-plan">'+LT_WEEK.map((wd,i)=>{
   const d=ltOffset(start,i),plans=ltPlansFor(d);
   const buttons=plans.slice(0,3).map(p=>{
     const cat=catByKey(p.category),name=catalog[p.category]?.[p.item]?.name||'Активность';
     return '<button type="button" class="lt-event '+(ltDone(d,p.category,p.item)?'done':'')+'" data-lt-edit-plan="'+LT_ESC(p.id)+'" title="'+LT_ESC(cat+' · '+name)+'">'+LT_ESC(name)+'</button>';
   }).join('');
   return '<div class="lt-plan-col '+(d===state.day?'active':'')+'"><button type="button" data-lt-day="'+d+'" class="lt-plan-date" style="background:none;border:0;color:inherit"><small>'+wd+'</small><b>'+Number(d.slice(-2))+'</b></button>'+buttons+(plans.length>3?'<div class="lt-plan-more">+'+(plans.length-3)+'</div>':'')+'</div>';
 }).join('')+'</div>';
}
function catByKey(id){return CATS.find(c=>c.id===id)?.name||'Разное'}
function ltHome(){
 return '<section class="lt-card">'+ltMonthControls()+ltWeekMarkup()+'<p class="lt-muted">'+ltDate(state.day).toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'})+'</p></section>'+
 '<section class="lt-card"><div class="lt-title"><h2>Направления</h2><span class="lt-muted">Отмечай выполненное</span></div>'+ltCategoryPills()+'</section>'+
 ltChecklist()+
 '<section class="lt-card"><div class="lt-title"><h2>Расписание недели</h2><button type="button" class="lt-secondary" id="lt-new-plan">+ План</button></div><div class="lt-actions" style="justify-content:space-between;margin-bottom:12px"><button type="button" class="lt-navbtn" data-lt-week="-7">‹ Неделя</button><button type="button" class="lt-navbtn" data-lt-week="7">Неделя ›</button></div>'+ltPlanGrid()+'<p class="lt-muted" style="margin-top:12px">Нажми на запланированную активность, чтобы изменить повтор или удалить её.</p></section>';
}
function ltCalendarGrid(){
 let out='<div class="lt-month">'+LT_WEEK.map(x=>'<span class="weekday">'+x+'</span>').join('');
 const first=(new Date(state.year,state.month,1).getDay()+6)%7;
 out+='<span></span>'.repeat(first);
 for(let i=1;i<=ltMonthDays();i++){
   const d=state.year+'-'+pad(state.month+1)+'-'+pad(i);
   out+='<button type="button" data-lt-day="'+d+'" class="'+(ltActive(d)?'done ':'')+(d===state.day?'sel':'')+'">'+i+(ltActive(d)?'<i></i>':'')+'</button>';
 }
 return out+'</div>';
}
function ltAnalytics(){
 const keys=ltCatalog();
 const activeDates=entries().filter(([d])=>ltActive(d));
 const totalDays=activeDates.length;
 const countAll=LT_ANALYTIC_CATS().reduce((sum,c)=>sum+count(c.id),0);
 const checked=entries().reduce((n,[d])=>n+LT_ANALYTIC_CATS().reduce((m,c)=>m+selections(d,c.id).length,0),0);
 const dates=Array(7).fill(0);
 activeDates.forEach(([d])=>dates[ltWeekday(d)]++);
 const maxWeek=Math.max(1,...dates);
 const categoryDetails=LT_ANALYTIC_CATS().map(c=>{
   const catItems=keys[c.id];
   let list=catItems.map((item,i)=>({name:item.name,n:countItem(c.id,i),active:item.active})).filter(x=>x.active||x.n);
   const maximum=Math.max(1,...list.map(x=>x.n));
   return '<section class="lt-card"><div class="lt-title"><h2>'+c.name+'</h2><b class="lt-peach">'+count(c.id)+' дн.</b></div>'+
     (list.map(x=>'<div class="lt-bar-item"><div class="lt-bar-head"><span>'+LT_ESC(x.name)+(x.active?'':' · архив')+'</span><b>'+x.n+'</b></div><div class="lt-track"><i style="width:'+(100*x.n/maximum)+'%"></i></div></div>').join('')||'<div class="lt-empty">В этом месяце занятий не было</div>')+'</section>';
 }).join('');
 const chart='<div class="lt-chart">'+LT_WEEK.map((day,i)=>'<div class="lt-chart-col"><div><i style="height:'+(dates[i]*100/maxWeek)+'%"></i></div><small>'+day+'</small><b>'+dates[i]+'</b></div>').join('')+'</div>';
 return '<section class="lt-card">'+ltMonthControls()+'<div class="lt-title" style="margin-top:14px"><h2>Общий календарь</h2><span class="lt-muted">● выполнено</span></div>'+ltCalendarGrid()+'</section>'+
 '<div class="lt-stats"><div class="lt-stat"><strong>'+totalDays+'</strong><span>активных дней</span></div><div class="lt-stat"><strong>'+checked+'</strong><span>выполнений всего</span></div><div class="lt-stat"><strong>'+countAll+'</strong><span>дней по категориям</span></div><div class="lt-stat"><strong>'+ltPlans().length+'</strong><span>записей в расписании</span></div></div>'+
 '<section class="lt-card"><div class="lt-title"><h2>Активность по дням недели</h2></div>'+chart+'</section>'+
 '<div class="lt-card"><div class="lt-title"><h2>Статистика каждой активности</h2></div><p class="lt-muted">Число выполнений за выбранный месяц. Шкала показывает относительную частоту внутри направления.</p></div>'+categoryDetails;
}
function ltBottom(){
 return '<nav class="lt-bottom" aria-label="Разделы"><button type="button" data-page="home" class="'+(state.page==='home'?'active':'')+'"><span>⌂</span>Главная</button><button type="button" data-page="insights" class="'+(state.page==='insights'?'active':'')+'"><span>▦</span>Календарь и аналитика</button></nav>';
}
function ltModal(){
 if(!LT.dialog)return '';
 let body='';
 if(LT.dialog.type==='activity'){
   const edit=LT.dialog.cat!=null&&Number.isInteger(LT.dialog.item);
   const cat=LT.dialog.cat||LT.cat;
   const entry=edit?ltCatalog()[cat]?.[LT.dialog.item]:null;
   body='<h3>'+(edit?'Редактировать активность':'Новая активность')+'</h3><form id="lt-activity-form">'+
     '<label class="lt-field"><span>Направление</span><select id="lt-activity-cat" '+(edit?'disabled':'')+'>'+LT_VISIBLE_CATS().map(c=>'<option value="'+c.id+'" '+(cat===c.id?'selected':'')+'>'+c.name+'</option>').join('')+'</select></label>'+
     '<label class="lt-field"><span>Название активности</span><input id="lt-activity-name" maxlength="70" required value="'+LT_ESC(entry?.name||'')+'" placeholder="Например, растяжка"></label>'+
     '<div class="lt-actions"><button type="submit" class="lt-primary">Сохранить</button><button type="button" class="lt-secondary" id="lt-modal-close">Отмена</button>'+
     (edit?'<button type="button" class="lt-secondary" id="lt-delete-activity">Удалить</button>':'')+'</div></form>';
 } else if(LT.dialog.type==='plan'){
   const plan=LT.dialog.id?ltPlans().find(p=>p.id===LT.dialog.id):null;
   const cat=LT.dialog.cat||plan?.category||LT.cat;
   const item=Number.isInteger(LT.dialog.item)?LT.dialog.item:(plan?.item??0);
   const items=ltCatalog()[cat].map((a,i)=>a.active?'<option value="'+i+'" '+(i===item?'selected':'')+'>'+LT_ESC(a.name)+'</option>':'').join('');
   const selectedDays=plan?.days||[];
   body='<h3>'+(plan?'Изменить расписание':'Запланировать активность')+'</h3><form id="lt-plan-form">'+
      '<label class="lt-field"><span>Направление</span><select id="lt-plan-cat">'+CATS.map(c=>'<option value="'+c.id+'" '+(cat===c.id?'selected':'')+'>'+c.name+'</option>').join('')+'</select></label>'+
      '<label class="lt-field"><span>Активность</span><select id="lt-plan-item">'+items+'</select></label>'+
      '<label class="lt-field"><span>Начало</span><input type="date" id="lt-plan-start" required value="'+(plan?.start||state.day)+'"></label>'+
      '<label class="lt-field"><span>Повторять каждую неделю по дням</span><div class="lt-days">'+LT_WEEK.map((d,i)=>'<label><input type="checkbox" class="lt-repeat-day" value="'+i+'" '+(selectedDays.includes(i)?'checked':'')+'><span>'+d+'</span></label>').join('')+'</div></label>'+
      '<p class="lt-muted">Если дни недели не выбраны — занятие запланировано только на указанную дату.</p>'+
      '<label class="lt-field"><span>Окончание повторов (необязательно)</span><input type="date" id="lt-plan-end" value="'+(plan?.end||'')+'"></label>'+
      '<div class="lt-actions"><button type="submit" class="lt-primary">Сохранить</button><button type="button" class="lt-secondary" id="lt-modal-close">Отмена</button>'+
      (plan?'<button type="button" class="lt-secondary" id="lt-delete-plan">Удалить</button>':'')+'</div></form>';
 }
 return '<div class="lt-modalwrap" id="lt-backdrop"><div class="lt-modal" role="dialog" aria-modal="true">'+body+'</div></div>';
}
function ltApp(){
 const home=state.page!=='insights';
 return '<div class="lt-app">'+ltHeading()+'<div class="lt-sync">'+cloudMarkup()+'</div>'+(home?ltHome():ltAnalytics())+
 '<div class="lt-actions" style="margin-top:22px"><button type="button" class="lt-secondary" id="export">↓ Скачать резервную копию</button><label class="lt-secondary">↑ Восстановить<input id="import" type="file" accept=".json,application/json" hidden></label></div></div>'+
 ltBottom()+ltModal();
}
app=ltApp;
render();
function ltClose(){LT.dialog=null;render()}
document.addEventListener('click',function(e){
 const b=e.target.closest('button');
 if(e.target.id==='lt-backdrop'){ltClose();return}
 if(!b)return;
 if(b.dataset.ltCat){LT.cat=b.dataset.ltCat;render()}
 else if(b.dataset.ltDay){ltChangeDate(b.dataset.ltDay)}
 else if(b.dataset.ltWeek){ltChangeDate(ltOffset(state.day,Number(b.dataset.ltWeek)))}
 else if(b.id==='lt-today'){ltChangeDate(iso(new Date()))}
 else if(b.id==='lt-new-activity'){LT.dialog={type:'activity',cat:LT.cat};render()}
 else if(b.dataset.ltEditActivity){
   const [cat,index]=b.dataset.ltEditActivity.split(':');
   LT.dialog={type:'activity',cat,item:Number(index)};render();
 }
 else if(b.id==='lt-new-plan'){LT.dialog={type:'plan',cat:LT.cat};render()}
 else if(b.dataset.ltEditPlan){LT.dialog={type:'plan',id:b.dataset.ltEditPlan};render()}
 else if(b.id==='lt-modal-close'){ltClose()}
 else if(b.id==='lt-delete-activity'){
   const {cat,item}=LT.dialog||{};
   const entries=ltCatalog();
   if(!entries[cat]?.[item])return;
   if(confirm('Удалить активность «'+entries[cat][item].name+'»? Она исчезнет из списка и расписания. Прошлые выполнения останутся в статистике.')){
     entries[cat][item].active=false;
     LT.dialog=null;ltCommitCatalog(entries);
   }
 }
 else if(b.id==='lt-delete-plan'){
   const id=LT.dialog?.id;if(!id)return;
   if(confirm('Удалить эту запись из расписания, включая все будущие повторы?')){
     LT.dialog=null;ltCommitPlans(ltPlans().filter(p=>p.id!==id));
   }
 }
});
document.addEventListener('change',function(e){
 if(e.target.id==='lt-plan-cat'){
   const cat=e.target.value;
   const items=ltCatalog()[cat];
   const select=document.getElementById('lt-plan-item');
   if(select)select.innerHTML=items.map((a,i)=>a.active?'<option value="'+i+'">'+LT_ESC(a.name)+'</option>':'').join('');
 }
});
document.addEventListener('submit',function(e){
 if(e.target.id==='lt-activity-form'){
   e.preventDefault();
   const name=document.getElementById('lt-activity-name')?.value.trim();
   const cat=document.getElementById('lt-activity-cat')?.value||LT.dialog?.cat;
   if(!name||name.length>70||!LT_VISIBLE_CATS().some(c=>c.id===cat))return;
   const next=ltCatalog();
   const i=LT.dialog?.item;
   if(Number.isInteger(i)&&LT.dialog?.cat===cat&&next[cat][i])next[cat][i].name=name;
   else next[cat].push({name,active:true});
   LT.cat=cat;LT.dialog=null;ltCommitCatalog(next);
 }else if(e.target.id==='lt-plan-form'){
   e.preventDefault();
   const cat=document.getElementById('lt-plan-cat')?.value;
   const item=Number(document.getElementById('lt-plan-item')?.value);
   const start=document.getElementById('lt-plan-start')?.value;
   const end=document.getElementById('lt-plan-end')?.value||'';
   const days=[...document.querySelectorAll('.lt-repeat-day:checked')].map(x=>Number(x.value)).sort((a,b)=>a-b);
   if(!ltCatalog()[cat]?.[item]?.active||!start)return;
   if(end&&end<start){alert('Конец повторов не может быть раньше начала');return}
   const id=LT.dialog?.id||('p-'+crypto.randomUUID());
   const entry={id,category:cat,item,start,end,days};
   const next=ltPlans().filter(p=>p.id!==id);next.push(entry);
   LT.cat=cat;LT.dialog=null;ltCommitPlans(next);
 }
});
