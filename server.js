const express=require('express'),crypto=require('crypto'),fs=require('fs'),path=require('path');
const {Pool}=require('pg');
const db=new Pool({connectionString:process.env.DATABASE_URL});
const q=async(s,p)=>(await db.query(s,p)).rows;
const app=express();
app.set('trust proxy',1);
app.use((req,res,next)=>{res.set({'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});next()});
app.use(express.json({limit:'5mb'}),express.static(path.join(__dirname,'public')));

const E={100:'Nickname заполнен неверно',101:'Пользователь с таким Nickname уже существует',102:'Пользователь был забанен',120:'Неверный Password',121:'Пользователя с таким Nickname не существует',130:'Ключ просрочен',131:'Данного ключа не существует'};
const fail=(c,s=400)=>{throw Object.assign(Error(E[c]?`Ошибка ${c}: ${E[c]}`:c),{status:s,show:true})};
const hits=new Map();setInterval(()=>hits.clear(),60000);
const limit=(req,res,next)=>{const n=(hits.get(req.ip)||0)+1;hits.set(req.ip,n);n>15?res.status(429).json({e:'Слишком много попыток, подождите минуту'}):next()};

const hash=(p,salt=crypto.randomBytes(16).toString('hex'))=>salt+':'+crypto.scryptSync(p,salt,32).toString('hex');
const same=(p,h)=>crypto.timingSafeEqual(Buffer.from(hash(p,h.split(':')[0])),Buffer.from(h));
const sid=req=>/(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie||'')?.[1];
const banned=u=>u.ban_until>new Date();
async function login(res,id){const t=crypto.randomBytes(32).toString('hex');
 await q('insert into sessions(token,user_id) values($1,$2)',[t,id]);
 await q('update users set login_at=now() where id=$1',[id]);
 res.cookie('sid',t,{httpOnly:true,sameSite:'strict',secure:!!process.env.RENDER,maxAge:2592e6});res.json({ok:1})}
const auth=async(req,res,next)=>{const [u]=await q("select u.*,s.akey from sessions s join users u on u.id=s.user_id where s.token=$1 and s.at>now()-interval '30 days'",[sid(req)||'']);
 if(!u||banned(u))return res.status(401).json({e:u?`Ошибка 102: ${E[102]}`:'Войдите заново'});req.u=u;next()};
const keyed=(req,res,next)=>req.u.key?next():res.status(403).json({e:'Нужен ключ доступа'});
const admin=async(req,res,next)=>{const r=await q('select 1 from keys where key=$1 and dev',[req.u.akey||'']);r.length?next():res.status(403).json({e:'Нет доступа'})};
const str=(v,max=100)=>typeof v==='string'&&v.length<=max?v:fail('Неверные данные');

app.post('/api/register',limit,async(req,res)=>{const {nick,pass}=req.body;
 if(typeof nick!=='string'||!/^[A-Za-z0-9_][a-z0-9_]{2,11}$/.test(nick))fail(100);
 if(!str(pass,200))fail('Введите Password');
 const [u]=await q('insert into users(nick,pass) values($1,$2) on conflict do nothing returning id',[nick,hash(pass)]);
 if(!u)fail(101);await login(res,u.id)});
app.post('/api/login',limit,async(req,res)=>{const [u]=await q('select * from users where lower(nick)=lower($1)',[str(req.body.nick)]);
 if(!u)fail(121);if(!same(str(req.body.pass,200),u.pass))fail(120);if(banned(u))fail(102);await login(res,u.id)});
app.post('/api/logout',async(req,res)=>{await q('delete from sessions where token=$1',[sid(req)||'']);res.json({ok:1})});
app.get('/api/me',auth,async(req,res)=>res.json({nick:req.u.nick,key:!!req.u.key,msgs:await q('select * from msgs order by id')}));
app.post('/api/key',limit,auth,async(req,res)=>{const k=str(req.body.key).trim().toUpperCase();
 const [r]=await q('select * from keys where key=$1',[k]);if(!r)fail(131);
 if(r.expires&&r.expires<new Date())fail(130);
 if(!r.dev&&!(await q('update keys set used_by=$1 where key=$2 and used_by is null returning key',[req.u.nick,k])).length)fail(130);
 await q('update users set key=$1 where id=$2',[k,req.u.id]);res.json({ok:1})});
app.get('/api/data',auth,keyed,(req,res)=>res.json(req.u.data));
app.post('/api/data',auth,keyed,async(req,res)=>{const {binders,notes}=req.body;
 await q('update users set data=$1 where id=$2',[JSON.stringify({binders,notes}),req.u.id]);res.json({ok:1})});
app.get('/api/law/:n',auth,keyed,(req,res)=>{const f=path.join(__dirname,'laws',(parseInt(req.params.n)||0)+'.txt');
 res.json({text:fs.existsSync(f)?fs.readFileSync(f,'utf8'):''})});

app.post('/api/admin/enter',limit,auth,async(req,res)=>{const k=str(req.body.key).trim().toUpperCase();
 if(!(await q('select 1 from keys where key=$1 and dev',[k])).length)fail('Нужен ключ разработчика',403);
 await q('update sessions set akey=$1 where token=$2',[k,sid(req)]);res.json({ok:1})});
app.get('/api/admin/:tab',auth,admin,async(req,res)=>{const sql={
 users:'select id,nick,key,login_at from users where ban_until is null or ban_until<=now() order by login_at desc',
 banned:'select id,nick,ban_by,ban_term,ban_reason from users where ban_until>now()',
 log:'select * from log order by id desc limit 300',msgs:'select * from msgs order by id',
 keys:'select * from keys where dev or (used_by is null and (expires is null or expires>now())) order by dev desc,key'}[req.params.tab];
 res.json(sql?await q(sql):[])});
const span=t=>{t=t.trim().toLowerCase();if(t==='perm')return 'infinity';
 if(!/^(\d{1,5}\s*[dhms]\s*)+$/.test(t))fail('Срок: Perm или 6d 3h 45m 23s');
 let s=0;for(const [,n,u] of t.matchAll(/(\d+)\s*([dhms])/g))s+=n*{d:86400,h:3600,m:60,s:1}[u];return new Date(Date.now()+s*1000)};
app.post('/api/admin/:act',auth,admin,async(req,res)=>{const b=req.body,a=req.params.act;let did,out={};
 const log=t=>q('insert into log(admin,action) values($1,$2)',[req.u.nick,t]);
 const user=async()=>(await q('select * from users where id=$1',[parseInt(b.id)||0]))[0]||fail('Пользователь не найден');
 const kick=id=>q('delete from sessions where user_id=$1',[id]);
 if(a==='gen'){const n=Math.min(Math.max(parseInt(b.count)||1,1),500),custom=str(b.custom||'').trim().toUpperCase(),dev=!!b.dev;
  if(custom&&!/^([A-Z0-9]{4}-){2}[A-Z0-9]{4}$/.test(custom))fail('Формат: XXXX-XXXX-XXXX');
  const exp=b.life&&!dev?span(b.life):null,part=()=>Array.from({length:4},()=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[crypto.randomInt(36)]).join('');
  out.keys=[];for(let i=0;i<(custom?1:n);i++){const k=custom||[part(),part(),part()].join('-');
   const r=await q('insert into keys(key,dev,expires) values($1,$2,$3) on conflict do nothing returning key',[k,dev,exp==='infinity'?null:exp]);
   if(!r.length)fail('Такой ключ уже есть');out.keys.push(k)}
  did=`Создание ключей${dev?' разработчика':''}: ${out.keys.length}`}
 else if(a==='delkey'){await q('delete from keys where key=$1',[str(b.id)]);if(b.dev)await q('update users set key=null where key=$1',[b.id]);did='Удаление ключа '+b.id}
 else if(a==='ban'){const u=await user();if(u.id===req.u.id)fail('Нельзя забанить себя');
  await q('update users set ban_until=$1,ban_by=$2,ban_term=$3,ban_reason=$4 where id=$5',[span(str(b.term)),req.u.nick,b.term,str(b.reason||'',300),u.id]);await kick(u.id);did=`Бан ${u.nick} (${b.term})`}
 else if(a==='unban'){const u=await user();await q('update users set ban_until=null where id=$1',[u.id]);did='Разбан '+u.nick}
 else if(a==='deluser'){const u=await user();await q('delete from users where id=$1',[u.id]);did='Удаление аккаунта '+u.nick}
 else if(a==='reset'){const u=await user();await q('update users set key=null where id=$1',[u.id]);did='Сброс ключа '+u.nick}
 else if(a==='newpass'){const u=await user();out.pass=crypto.randomBytes(6).toString('base64url');
  await q('update users set pass=$1 where id=$2',[hash(out.pass),u.id]);await kick(u.id);did='Сброс пароля '+u.nick}
 else if(a==='msg'){const t=str(b.text,500).trim()||fail('Введите текст');
  b.id?await q('update msgs set text=$1 where id=$2',[t,b.id]):await q('insert into msgs(text) values($1)',[t]);did=b.id?'Изменение сообщения':'Новое сообщение'}
 else if(a==='delmsg'){await q('delete from msgs where id=$1',[b.id]);did='Удаление сообщения'}
 else fail('Неизвестное действие');
 await log(did);res.json(out)});
app.use((err,req,res,next)=>{if(!err.show)console.error(err);res.status(err.status||500).json({e:err.show?err.message:'Ошибка сервера'})});

(async()=>{await db.query(`
create table if not exists users(id serial primary key,nick text not null,pass text not null,key text,login_at timestamptz default now(),ban_until timestamptz,ban_by text,ban_term text,ban_reason text,data jsonb default '{}');
create unique index if not exists users_nick on users(lower(nick));
create table if not exists sessions(token text primary key,user_id int references users on delete cascade,akey text,at timestamptz default now());
create table if not exists keys(key text primary key,dev boolean default false,expires timestamptz,used_by text);
create table if not exists log(id serial primary key,admin text,action text,at timestamptz default now());
create table if not exists msgs(id serial primary key,text text)`);
 if(process.env.DEV_KEY)await q('insert into keys(key,dev) values($1,true) on conflict do nothing',[process.env.DEV_KEY.toUpperCase()]);
 app.listen(process.env.PORT||3000)})();
