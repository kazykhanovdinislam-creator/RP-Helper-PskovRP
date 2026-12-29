const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const DEPS=['МВД','МЧС','СМП','Росгвардия','ФСБ','УМВД','УФСБ','Прокуратура','СК РФ','ОПГ'],BIND=[...DEPS,'Таксист','Курьер','Дальнобойщик','Шофёр','Граждан'];
const LAWS=['О федеральной службе безопасности','О полиции','О войсках национальной гвардии Российской Федерации','О внешней разведке','О государственной охране','О защите населения и территорий от чрезвычайных ситуаций природного и техногенного характера','Об органах принудительного исполнения Российской Федерации','Об учреждениях и органах уголовно-исполнительной системы Российской Федерации','Об основах охраны здоровья граждан в Российской Федерации','О противодействии коррупции','О государственной гражданской службе Российской Федерации','О противодействии легализации (отмыванию) доходов, полученных преступным путём, и финансированию терроризма'];
const AT={gen:'Генерация ключей',users:'Список пользователей',log:'Лог Администрации',msgs:'Сообщения',banned:'Список забаненных пользователей',keys:'Активные ключи'};
const SK='<div class="sk"></div><div class="sk"></div>';
let me=null,demo=false,data={binders:[],notes:[]},tips={},tab='Биндеры',sub='МВД',law=null,find='',arts=[],atab=null,rows=[];
try{document.documentElement.dataset.theme=localStorage.theme||'dark'}catch{}
async function api(url,body){const r=await fetch('/api/'+url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined);
 const j=await r.json().catch(()=>({}));if(!r.ok){if(r.status===401&&me)auth(j.e);throw Error(j.e||'Ошибка сети')}return j}
const save=()=>demo?null:api('data',data);
const tabs=(list,cur,a)=>`<nav>${list.map(([id,name])=>`<button data-a="${a}" data-id="${id}" class="${id===cur?'on':''}">${name}</button>`).join('')}</nav>`;
const pairs=l=>l.map(x=>[x,x]),btn=(a,id,name)=>`<button data-a="${a}" data-id="${esc(id)}">${name}</button>`;
function ask(title,fields,onOk,ok='Сохранить',extra=''){const d=$('#dlg');
 d.innerHTML=`<h3>${esc(title)}</h3>`+fields.map(([n,l,v='',big])=>`<label>${l}${big?`<textarea name="${n}">${esc(v)}</textarea>`:`<input name="${n}" value="${esc(v)}">`}</label>`).join('')+extra+`<p class="err"></p><div class="row">${onOk?`<button class="main" id="ok">${ok}</button>`:''}<button id="no">Закрыть</button></div>`;
 $('#no').onclick=()=>d.close();
 d.querySelectorAll('[data-cmd]').forEach(b=>b.onclick=()=>{const t=d.querySelector('textarea');t.value+=(t.value&&!t.value.endsWith('\n')?'\n':'')+b.dataset.cmd+' ';t.focus()});
 if(onOk)$('#ok').onclick=async()=>{const v=Object.fromEntries([...d.querySelectorAll('[name]')].map(e=>[e.name,e.value]));
  try{const after=await onOk(v);d.close();if(typeof after==='function')after()}catch(e){d.querySelector('.err').textContent=e.message}};
 if(!d.open)d.showModal()}
const banners=()=>$('#msgs').innerHTML=(me?.msgs||[]).map(m=>`<div class="msg">${esc(m.text)}</div>`).join('');
function auth(err=''){me=null;demo=false;atab=null;data={binders:[],notes:[]};banners();$('#dlg').close();
 $('#main').innerHTML=`<h2>Вход и регистрация</h2><input id="nick" placeholder="Nickname" autocomplete="username"><input id="pass" type="password" placeholder="Password"><p class="err">${esc(err)}</p><div class="row"><button class="main" data-a="sign" data-id="login">Войти</button>${btn('sign','register','Зарегистрироваться')}${btn('demo','','Демо без регистрации')}</div><p class="item">Nickname: 3-12 символов. Английские буквы, цифры и _. Заглавная только первая.</p>`}
function keyScreen(){atab=null;$('#main').innerHTML=`<h2>Ключ доступа</h2><input id="key" placeholder="XXXX-XXXX-XXXX" maxlength="14"><p class="err"></p><button class="main" data-a="key">Активировать</button>`}
async function start(){$('#main').innerHTML=SK;try{me=await api('me')}catch{return auth()}banners();if(!me.key)return keyScreen();
 data={binders:[],notes:[],...await api('data')};render()}
function render(){atab=null;let h=(demo?`<p class="msg">Демо: ничего не сохраняется. ${btn('exit','','Выйти')}</p>`:'')+tabs(pairs(['Биндеры','ФЗ','Помогатор','Заметки']),tab,'tab');
 const search=`<input id="find" placeholder="Поиск" value="${esc(find)}">`;
 if(tab==='Биндеры')h+=tabs(pairs(BIND),sub,'sub')+`<button class="main" data-a="edit" data-id="binders:">Добавить биндер</button>`;
 if(tab==='Заметки')h+=`<button class="main" data-a="edit" data-id="notes:">Добавить заметку</button>`;
 if(tab==='Помогатор')h+=tabs(pairs(DEPS),sub,'sub')+search;
 if(tab==='ФЗ')h+=(law===null?'':btn('back','','Все законы')+`<h3>ФЗ «${LAWS[law]}»</h3>`)+search;
 $('#main').innerHTML=h+'<p class="err"></p><div id="list"></div>';fill()}
function fill(){const has=s=>s.toLowerCase().includes(find.toLowerCase());let h='';
 if(tab==='Биндеры'||tab==='Заметки'){const k=tab==='Заметки'?'notes':'binders';
  h=data[k].filter(x=>k==='notes'||x.dep===sub).map(x=>`<div class="item">${x.title?`<b>${esc(x.title)}</b>\n`:''}${esc(x.text)}<div class="row">${btn('copy',k+':'+x.id,'Копировать')}${btn('edit',k+':'+x.id,'Изменить')}${btn('del',k+':'+x.id,'Удалить')}</div></div>`).join('')||'<p class="item">Пока пусто. Добавьте первую запись.</p>'}
 else if(tab==='Помогатор')h=(tips[sub]||[]).filter(t=>has(t.join(' '))).map(([q,a])=>`<div class="item"><b>${esc(q)}</b>\n${esc(a)}</div>`).join('')||'<p class="item">Ничего не найдено.</p>';
 else if(law===null)h=LAWS.map((n,i)=>has(n)?`<div class="item">${btn('law',i,`ФЗ «${n}»`)}</div>`:'').join('');
 else{const num=/^\d+(\.\d+)?$/.test(find)&&RegExp('^\\s*Статья\\s+'+find.replace('.','\\.')+'(?!\\.?\\d)');
  h=arts.filter(t=>num?num.test(t):has(t)).map(t=>`<div class="item">${esc(t)}</div>`).join('')||`<p class="item">${arts.length?'Ничего не найдено.':demo?'В демо тексты законов недоступны.':`Текст ещё не добавлен: положите файл laws/${law+1}.txt в репозиторий.`}</p>`}
 $('#list').innerHTML=h}
const row=id=>{const [k,i]=id.split(':');return[k,data[k].find(x=>x.id==i),i]};
const when=d=>new Date(d).toTimeString().slice(0,5)+' '+new Date(d).toLocaleDateString('ru-RU');
async function admin(){const t=atab;if(!t)return;
 if(t!=='gen'){const got=await api('admin/'+t);if(t!==atab)return;rows=got}
 let h=`<div class="row">${btn('close','','Назад')}${btn('atab',t,'Обновить')}</div>`+tabs(Object.entries(AT),t,'atab')+'<p class="err"></p>';
 if(t==='gen')h+=`<label>Количество<input id="count" type="number" value="5" min="1" max="500"></label><input id="custom" placeholder="Свой ключ XXXX-XXXX-XXXX"><input id="life" placeholder="Срок действия, например 30d (пусто: бессрочно)">`+[['0',''],['1',' разработчика']].map(([d,w])=>`<div class="row">${btn('gen','one:'+d,'Сгенерировать ключ'+w)}${btn('gen','many:'+d,'Сгенерировать ключи'+w)}${btn('gen','custom:'+d,'Свой ключ'+w)}</div>`).join('')+'<pre id="out" class="item"></pre>';
 else{if(t==='msgs')h+=btn('act','msg:','Новое сообщение')+'<h3>Активные сообщения</h3>';
  const acts=(id,...l)=>`<div class="row">${l.map(([a,n])=>btn('act',a+':'+id,n)).join('')}</div>`;
  h+=rows.map(r=>'<div class="item">'+({
   users:()=>`${esc(r.nick)} - скрыт - ${when(r.login_at)} - ${esc(r.key||'нет ключа')}`+acts(r.id,['ban','Бан'],['deluser','Удалить аккаунт'],['reset','Сброс ключа'],['newpass','Новый пароль']),
   banned:()=>`${esc(r.nick)} - ${esc(r.ban_by)} - ${esc(r.ban_term)} - ${esc(r.ban_reason||'без причины')}`+acts(r.id,['unban','Разбанить']),
   log:()=>`${esc(r.admin)} - ${esc(r.action)} - ${when(r.at)}`,
   msgs:()=>esc(r.text)+acts(r.id,['msg','Изменить'],['delmsg','Удалить']),
   keys:()=>`<b class="${r.dev?'red':''}">${esc(r.key)}</b>`+acts(r.key,['copykey','Копировать'],['delkey','Удалить'])
  })[t]()+'</div>').join('')||'<p class="item">Список пуст.</p>'}
 $('#main').innerHTML=h}
const A={
 sign:async a=>{await api(a,{nick:$('#nick').value.trim(),pass:$('#pass').value});await start()},
 key:async()=>{await api('key',{key:$('#key').value});await start()},
 demo:()=>{demo=true;tab='Биндеры';sub='МВД';data={binders:[{id:1,dep:'МВД',text:'/me достал удостоверение и показал гражданину'}],notes:[]};render()},
 exit:()=>auth(),close:()=>me&&!me.key?keyScreen():render(),
 tab:id=>{tab=id;sub='МВД';law=null;find='';render()},sub:id=>{sub=id;find='';render()},back:()=>{law=null;find='';render()},
 law:async id=>{law=+id;find='';arts=[];render();if(demo)return;$('#list').innerHTML=SK;
  const {text}=await api('law/'+(law+1));arts=text?text.split(/\r?\n(?=\s*Статья\s+\d)/):[];fill()},
 edit:id=>{const [k,x]=row(id),note=k==='notes';
  ask(note?'Заметка':'Биндер',[...(note?[['title','Заголовок',x?.title]]:[]),['text',note?'Описание':'Текст биндера',x?.text,1]],async v=>{
   if(!(v.text+(v.title||'')).trim())throw Error('Заполните поле');
   x?Object.assign(x,v):data[k].push({id:Date.now(),...(note?{}:{dep:sub}),...v});await save();fill()},'Сохранить',
   note?'':`<div class="wheel">${['/me','/do','/try','/todo'].map(c=>`<button data-cmd="${c}">${c}</button>`).join('')}</div>`)},
 del:id=>{const [k,,i]=row(id);ask('Удалить запись?',[],async()=>{data[k]=data[k].filter(x=>x.id!=i);await save();fill()},'Удалить')},
 copy:async(id,b)=>{const [,x]=row(id);await navigator.clipboard.writeText([x.title,x.text].filter(Boolean).join('\n'));b.textContent='Скопировано'},
 atab:async id=>{atab=id;await admin()},
 gen:async id=>{const [m,d]=id.split(':'),custom=m==='custom'?$('#custom').value.trim():'';if(m==='custom'&&!custom)throw Error('Введите свой ключ');
  const o=await api('admin/gen',{count:m==='many'?$('#count').value:1,custom,life:$('#life').value,dev:d==='1'});$('#out').textContent=o.keys.join('\n')},
 act:async(id,b)=>{const [a,i]=id.split(':'),r=rows.find(x=>String(x.id??x.key)===i);
  const done=async()=>{me=await api('me');banners();return admin};
  if(a==='copykey'){await navigator.clipboard.writeText(i);b.textContent='Скопировано'}
  else if(a==='ban')ask('Бан '+r.nick,[['term','Срок бана: Perm, 1d или 6d 3h 45m 23s'],['reason','Причина (необязательно)']],async v=>{await api('admin/ban',{id:i,...v});return done()},'Бан');
  else if(a==='msg')ask('Сообщение',[['text','Текст',i?r.text:'',1]],async v=>{await api('admin/msg',{id:i||null,...v});return done()},'Отправить');
  else ask(b.textContent+'?',[],async()=>{const o=await api('admin/'+a,{id:i,dev:r?.dev});const next=await done();
    return o.pass?()=>{next();ask('Новый пароль для '+r.nick,[['p','Передайте пользователю',o.pass]])}:next},'Да')},
 settings:()=>{ask('Настройки',[],null,'',`<div class="row">${btn('theme','dark','Чёрная тема')}${btn('theme','light','Белая тема')}${me?btn('logout','','Выйти из аккаунта'):''}</div>`);$('#dlg').insertAdjacentHTML('beforeend','<p>By Poterial_Parol</p>')},
 theme:id=>{document.documentElement.dataset.theme=id;try{localStorage.theme=id}catch{}},
 logout:async()=>{await api('logout',{});auth()},
 offer:()=>ask('Оферта',[],null,'','<p>RP-Helper даёт инструменты для ролевой игры: биндеры, заметки, советы и тексты законов. Материалы справочные и не заменяют юриста или врача. Обычный ключ активируется один раз. Администратор может заблокировать или удалить аккаунт за нарушения. Не используйте здесь пароль от игры или почты.</p>'),
 policy:()=>ask('Политика данных',[],null,'','<p>Храним Nickname, хеш пароля (сам пароль не хранится), время входа, ключ, биндеры, заметки и данные о бане. Для входа используется один cookie, для темы локальная память браузера. Данные лежат у хостинга и в базе данных, для рекламы не передаются. Удаление аккаунта выполняет администратор по запросу.</p>')};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b)return;
 try{await A[b.dataset.a](b.dataset.id,b)}catch(x){const p=$('#main .err');p&&!$('#dlg').open?p.textContent=x.message:ask(x.message,[])}});
document.addEventListener('input',e=>{if(e.target.id==='find'){find=e.target.value.trim();fill()}});
let taps=[];
$('#logo').onclick=()=>{const n=Date.now();taps=[...taps.filter(t=>n-t<1500),n];if(taps.length<3)return;taps=[];
 if(!me)return ask('Сначала войдите в аккаунт',[]);
 ask('Admin панель',[['key','Ключ разработчика']],async v=>{await api('admin/enter',v);atab='gen';return admin},'Открыть')};
setInterval(async()=>{if(!me)return;try{const had=me.key;me=await api('me');banners();
 if(had&&!me.key)keyScreen();else if(atab&&atab!=='gen'&&!$('#dlg').open)await admin()}catch{}},10000);
fetch('tips.json').then(r=>r.json()).then(t=>{tips=t;if(tab==='Помогатор'&&$('#list'))fill()});
start().catch(e=>auth(e.message));
