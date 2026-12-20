const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto');
const PORT=process.env.PORT||3000,GOOGLE_CLIENT_ID=String(process.env.GOOGLE_CLIENT_ID||'').trim(),ROOT=__dirname,PUB=path.join(ROOT,'public'),DBF=path.join(ROOT,'data','db.json');
const ADMIN_EMAILS=String(process.env.ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
const GITHUB_TOKEN=String(process.env.GITHUB_TOKEN||'').trim();
const GITHUB_REPO=String(process.env.GITHUB_REPO||'thanh6a5dep9-eng/on-tap-cac-mon').trim();
const GITHUB_API=String(process.env.GITHUB_API_URL||'https://api.github.com').replace(/\/$/,'');
const TOKENINFO_URL=String(process.env.GOOGLE_TOKENINFO_URL||'https://oauth2.googleapis.com/tokeninfo');
const OVF=path.join(ROOT,'data','overrides.json');
const SESSION_SECRET=String(process.env.SESSION_SECRET||'').trim()||crypto.createHash('sha256').update('on-tap-session|'+GITHUB_TOKEN+'|'+GOOGLE_CLIENT_ID).digest('hex');
function b64u(x){return Buffer.from(x).toString('base64url')}
function signSession(profile){
  const payload=b64u(JSON.stringify({sub:profile.sub,name:profile.name,picture:profile.picture||'',exp:Date.now()+30*24*3600*1000}));
  const sig=crypto.createHmac('sha256',SESSION_SECRET).update(payload).digest('base64url');
  return payload+'.'+sig;
}
function readSession(req){
  const h=String(req.headers.authorization||'');
  if(!h.startsWith('Bearer '))return null;
  const [payload,sig]=h.slice(7).split('.');
  if(!payload||!sig)return null;
  const want=crypto.createHmac('sha256',SESSION_SECRET).update(payload).digest('base64url');
  const a=Buffer.from(sig),b=Buffer.from(want);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return null;
  try{const d=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));
    if(!d.sub||!(d.exp>Date.now()))return null;
    return {sub:String(d.sub),name:String(d.name||'Bạn học').slice(0,60),picture:String(d.picture||'').slice(0,500)};
  }catch(e){return null}
}
function deviceIdOf(req,b){
  const id=String((b&&b.deviceId)||req.headers['x-device-id']||'').trim();
  return /^[A-Za-z0-9_-]{8,128}$/.test(id)?id:'';
}
function ownsAttempt(a,session,deviceId){
  if(session)return a.authType==='google'&&!!a.googleSub&&a.googleSub===session.sub;
  return a.authType!=='google'&&!!deviceId&&!!a.deviceId&&a.deviceId===deviceId;
}
let overrides={version:1,overrides:{},checked:{},deleted:[]};
function normDeleted(d){
  const raw=Array.isArray(d)?d:(d&&typeof d==='object'?Object.keys(d):[]);
  return[...new Set(raw.map(x=>String(x||'')).filter(x=>x&&x.length<=3000))];
}
function normOverrides(o){return{version:1,overrides:(o&&o.overrides&&typeof o.overrides==='object'&&!Array.isArray(o.overrides))?o.overrides:{},checked:(o&&o.checked&&typeof o.checked==='object'&&!Array.isArray(o.checked))?o.checked:{},deleted:normDeleted(o&&o.deleted)}}
try{overrides=normOverrides(JSON.parse(fs.readFileSync(OVF,'utf8')))}catch(e){}
function adminConfigured(){return !!(GOOGLE_CLIENT_ID&&ADMIN_EMAILS.length&&GITHUB_TOKEN)}
async function githubOverrides(method,bodyObj){
  const r=await fetch(GITHUB_API+'/repos/'+GITHUB_REPO+'/contents/data/overrides.json',{
    method,headers:{'Authorization':'Bearer '+GITHUB_TOKEN,'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},
    body:bodyObj?JSON.stringify(bodyObj):undefined});
  const d=await r.json().catch(()=>null);
  return {status:r.status,ok:r.ok,data:d};
}
async function loadOverridesFromGitHub(){
  if(!GITHUB_TOKEN)return;
  try{const r=await githubOverrides('GET');
    if(r.ok&&r.data&&r.data.content){
      const o=JSON.parse(Buffer.from(String(r.data.content).replace(/\n/g,''),'base64').toString('utf8'));
      overrides=normOverrides(o);
    }else if(r.status!==404)console.log('Không tải được overrides từ GitHub (mã '+r.status+'), dùng bản trong gói.');
  }catch(e){console.log('Không tải được overrides từ GitHub, dùng bản trong gói.')}
}
async function commitOverrides(){
  const cur=await githubOverrides('GET');
  const payload={message:'Admin cập nhật đáp án',content:Buffer.from(JSON.stringify(overrides,null,2)+'\n','utf8').toString('base64')};
  if(cur.ok&&cur.data&&cur.data.sha)payload.sha=cur.data.sha;
  else if(cur.status!==404)throw new Error('GitHub trả mã '+cur.status);
  const r=await githubOverrides('PUT',payload);
  if(!r.ok)throw new Error('GitHub trả mã '+r.status+((r.data&&r.data.message)?': '+r.data.message:''));
}
async function verifyGoogle(credential){
  if(!GOOGLE_CLIENT_ID)throw Object.assign(new Error('Đăng nhập Google chưa được cấu hình trên máy chủ'),{code:503});
  if(!credential)throw Object.assign(new Error('Thiếu mã đăng nhập Google'),{code:400});
  let info;
  try{const r=await fetch(TOKENINFO_URL+'?id_token='+encodeURIComponent(credential));
    info=await r.json().catch(()=>null);
    if(!r.ok||!info)throw new Error('tokeninfo');
  }catch(e){throw Object.assign(new Error('Không xác minh được đăng nhập Google, thử lại sau'),{code:401});}
  const issOk=info.iss==='accounts.google.com'||info.iss==='https://accounts.google.com';
  if(info.aud!==GOOGLE_CLIENT_ID||!issOk||!info.sub||!(+info.exp*1000>Date.now()))
    throw Object.assign(new Error('Mã đăng nhập Google không hợp lệ hoặc đã hết hạn'),{code:401});
  return info;
}
async function requireAdmin(credential){
  if(!credential)throw Object.assign(new Error('Tài khoản Google này không phải admin'),{code:403});
  if(!adminConfigured())throw Object.assign(new Error('Admin chưa được cấu hình (thiếu GOOGLE_CLIENT_ID, ADMIN_EMAILS hoặc GITHUB_TOKEN)'),{code:503});
  const info=await verifyGoogle(credential);
  const email=String(info.email||'').toLowerCase();
  const verified=info.email_verified===true||info.email_verified==='true';
  if(!email||!verified||!ADMIN_EMAILS.includes(email))
    throw Object.assign(new Error('Tài khoản Google này không phải admin'),{code:403});
  return info;
}
function cleanOverride(o){
  if(!o||typeof o!=='object')return null;
  const out={};
  if(typeof o.stem==='string'&&o.stem.trim())out.stem=o.stem.trim().slice(0,4000);
  if(Array.isArray(o.options)){
    if(o.options.length!==4||o.options.some(x=>typeof x!=='string'||!x.trim()))return null;
    out.options=o.options.map(x=>x.trim().slice(0,2000));
  }
  if(typeof o.answer==='string'&&o.answer.trim())out.answer=o.answer.trim().slice(0,200);
  if(Array.isArray(o.items)){
    if(o.items.length>8)return null;
    out.items=o.items.map(it=>({text:String(it&&it.text||'').trim().slice(0,2000),mark:it&&it.mark==='Đ'?'Đ':'S'}));
    if(out.items.some(it=>!it.text))return null;
  }
  out.updatedAt=new Date().toISOString();
  return out;
}
let db={attempts:[]};
try{db=JSON.parse(fs.readFileSync(DBF,'utf8'))}catch(e){}
if(!Array.isArray(db.attempts))db.attempts=[];
const presence=new Map();
const NOTI_TTL_MS=Math.max(1000,Math.min(10*60*1000,+process.env.NOTI_TTL_MS||2*60*1000));
const privateNotifications=new Map(); // identity -> [{id,kind,message,at,expiresAt}]
let broadcastNotifications=[]; // [{id,kind,message,at,expiresAt,seen:Set}]
let reloadVersion=Date.now().toString(36)+'-'+crypto.randomBytes(6).toString('hex');
function save(){fs.mkdirSync(path.dirname(DBF),{recursive:true});const t=DBF+'.tmp';fs.writeFileSync(t,JSON.stringify(db,null,2));fs.renameSync(t,DBF)}
function send(res,code,type,body){res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body)}
function json(res,code,obj){send(res,code,'application/json; charset=utf-8',JSON.stringify(obj))}
function body(req){return new Promise((resolve,reject)=>{let s='';req.on('data',c=>{s+=c;if(s.length>5e6)req.destroy()});req.on('end',()=>{try{resolve(s?JSON.parse(s):{})}catch(e){reject(e)}})})}
function online(callerId){const now=Date.now();for(const[k,v]of presence)if(now-v.at>30000)presence.delete(k);
  return[...presence.values()].sort((a,b)=>a.name.localeCompare(b.name,'vi'))
    .map(v=>({name:v.name,page:v.page,authType:v.authType,picture:v.picture||'',mine:!!callerId&&v.id===callerId}))}
function summary(a){const{detail,events,userId,googleSub,deviceId,...rest}=a;return{...rest,authType:rest.authType==='google'?'google':'guest',hasTimeline:Array.isArray(events)&&events.length>0}}
function leaderboard(q){
  let list=db.attempts.filter(a=>(!q.subject||a.subject===q.subject)&&(!q.mode||a.mode===q.mode));
  const best=new Map();
  for(const a of list){const who=(a.authType==='google'&&a.googleSub)?'google:'+a.googleSub:(a.deviceId||a.userId);const k=who+'|'+a.subject+'|'+a.mode;const old=best.get(k);
    if(!old||a.score>old.score||(a.score===old.score&&(a.durationSec<old.durationSec||(a.durationSec===old.durationSec&&a.at<old.at))))best.set(k,a)}
  return[...best.values()].sort((a,b)=>b.score-a.score||a.durationSec-b.durationSec||a.at-b.at).slice(0,50).map(summary);
}

function userKeyOf(a){
  const raw=(a.authType==='google'&&a.googleSub)?'google:'+a.googleSub:(a.deviceId||a.userId||('name:'+a.name));
  return crypto.createHash('sha256').update('admin-user|'+raw).digest('hex').slice(0,24);
}
function prunePresence(){
  const now=Date.now();for(const[k,v]of presence)if(now-v.at>30000)presence.delete(k);
}
function notiTarget(id){
  return crypto.createHmac('sha256',SESSION_SECRET).update('noti-target|'+id).digest('hex').slice(0,32);
}
function cleanNotiMessage(value){
  return String(value||'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim().slice(0,300);
}
function pruneNotifications(){
  const now=Date.now();
  for(const[id,list]of privateNotifications){
    const fresh=list.filter(n=>n.expiresAt>now);
    if(fresh.length)privateNotifications.set(id,fresh);else privateNotifications.delete(id);
  }
  broadcastNotifications=broadcastNotifications.filter(n=>n.expiresAt>now);
}
function identityOf(req,b){
  const sess=readSession(req);
  if(sess)return 'google:'+sess.sub;
  return deviceIdOf(req,b);
}
function adminOnline(){
  prunePresence();
  return[...presence.values()].sort((a,b)=>b.at-a.at)
    .map(v=>({name:v.name,page:v.page,authType:v.authType,picture:v.picture||'',at:v.at,target:notiTarget(v.id)}));
}
function adminUsers(subject){
  const groups=new Map();
  for(const a of db.attempts){
    if(subject&&a.subject!==subject)continue;
    const key=userKeyOf(a);
    let g=groups.get(key);
    if(!g){g={key,name:a.name,authType:a.authType==='google'?'google':'guest',picture:a.picture||'',attempts:[]};groups.set(key,g)}
    if(a.at>=(g.lastAt||0)){g.name=a.name;g.picture=a.picture||g.picture;g.lastAt=a.at}
    g.attempts.push(summary(a));
  }
  return[...groups.values()].map(g=>{
    g.attempts.sort((a,b)=>b.at-a.at);
    g.count=g.attempts.length;
    g.best=g.attempts.reduce((m,a)=>Math.max(m,a.score||0),0);
    g.subjects=[...new Set(g.attempts.map(a=>a.subject))];
    return g;
  }).sort((a,b)=>b.lastAt-a.lastAt);
}
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const server=http.createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,'http://x'),p=decodeURIComponent(u.pathname);
    if(p==='/api/config'&&req.method==='GET')return json(res,200,{googleClientId:GOOGLE_CLIENT_ID,adminConfigured:adminConfigured()});
    if(p==='/api/reload-version'&&req.method==='GET')return json(res,200,{version:reloadVersion});
    if(p==='/api/auth/google'&&req.method==='POST'){const b=await body(req);
      try{const info=await verifyGoogle(String(b.credential||''));
        const profile={sub:String(info.sub),name:String(info.name||'Bạn học').slice(0,60),picture:String(info.picture||'')};
        return json(res,200,{profile,sessionToken:signSession(profile)});
      }catch(e){return json(res,e.code||401,{error:e.message});}}
    if(p==='/api/overrides'&&req.method==='GET')return json(res,200,{version:1,overrides:overrides.overrides,deleted:overrides.deleted});
    if(p==='/api/admin/state'&&req.method==='POST'){const b=await body(req);
      try{await requireAdmin(String(b.credential||''));return json(res,200,{ok:true,overrides});}
      catch(e){return json(res,e.code||401,{error:e.message});}}
    if(p==='/api/admin/login'&&req.method==='POST'){const b=await body(req);
      try{const info=await requireAdmin(String(b.credential||''));
        return json(res,200,{ok:true,name:String(info.name||'Admin').slice(0,60),picture:String(info.picture||'')});
      }catch(e){return json(res,e.code||401,{error:e.message});}}
    if((p==='/api/admin/save'||p==='/api/admin/delete'||p==='/api/admin/check'||p==='/api/admin/delete-question'||p==='/api/admin/restore-question')&&req.method==='POST'){const b=await body(req);
      try{await requireAdmin(String(b.credential||''));
        const key=String(b.key||'');
        if(!key||key.length>3000)return json(res,400,{error:'Thiếu khóa câu hỏi'});
        const prev=JSON.stringify(overrides);
        if(p.endsWith('/check')){if(b.checked)overrides.checked[key]={at:new Date().toISOString()};else delete overrides.checked[key];}
        else if(p.endsWith('/delete-question')){if(!overrides.deleted.includes(key))overrides.deleted.push(key);}
        else if(p.endsWith('/restore-question')){overrides.deleted=overrides.deleted.filter(k=>k!==key);}
        else if(p.endsWith('/delete')){delete overrides.overrides[key];delete overrides.checked[key];}
        else{const o=cleanOverride(b.override);if(!o)return json(res,400,{error:'Dữ liệu sửa chưa hợp lệ'});overrides.overrides[key]=o;delete overrides.checked[key];}
        try{await commitOverrides();}
        catch(e){overrides=JSON.parse(prev);return json(res,502,{error:'Chưa lưu bền được lên GitHub: '+e.message});}
        return json(res,200,{ok:true,overrides});
      }catch(e){return json(res,e.code||401,{error:e.message});}}

    if(p==='/api/admin/users'&&req.method==='POST'){const b=await body(req);
      try{await requireAdmin(String(b.credential||''));
        return json(res,200,{ok:true,online:adminOnline(),users:adminUsers(String(b.subject||''))});
      }catch(e){return json(res,e.code||401,{error:e.message});}}
    if(p==='/api/admin/notify'&&req.method==='POST'){const b=await body(req);
      try{await requireAdmin(String(b.credential||''));
        const message=cleanNotiMessage(b.message);
        if(!message)return json(res,400,{error:'Nhập nội dung thông báo trước đã'});
        prunePresence();pruneNotifications();
        const target=String(b.target||'');
        const recipient=[...presence.values()].find(v=>notiTarget(v.id)===target);
        if(!recipient)return json(res,404,{error:'Người này vừa offline hoặc không còn trong danh sách online'});
        const queue=privateNotifications.get(recipient.id)||[];
        if(queue.length>=10)return json(res,429,{error:'Người này đang có quá nhiều thông báo chưa xem, chờ một chút nhé'});
        const noti={id:crypto.randomUUID(),kind:'private',message,at:Date.now(),expiresAt:Date.now()+NOTI_TTL_MS};
        queue.push(noti);privateNotifications.set(recipient.id,queue);
        return json(res,201,{ok:true,id:noti.id,recipient:recipient.name,expiresAt:noti.expiresAt});
      }catch(e){return json(res,e.code||401,{error:e.message});}}
    if(p==='/api/admin/notify-all'&&req.method==='POST'){const b=await body(req);
      try{await requireAdmin(String(b.credential||''));
        const message=cleanNotiMessage(b.message);
        if(!message)return json(res,400,{error:'Nhập nội dung thông báo trước đã'});
        prunePresence();pruneNotifications();
        if(broadcastNotifications.length>=10)return json(res,429,{error:'Đang có quá nhiều thông báo chung còn hiệu lực, chờ một chút nhé'});
        const noti={id:crypto.randomUUID(),kind:'broadcast',message,at:Date.now(),expiresAt:Date.now()+NOTI_TTL_MS,seen:new Set()};
        broadcastNotifications.push(noti);
        return json(res,201,{ok:true,id:noti.id,online:presence.size,expiresAt:noti.expiresAt});
      }catch(e){return json(res,e.code||401,{error:e.message});}}
    if(p==='/api/admin/force-reload'&&req.method==='POST'){const b=await body(req);
      try{await requireAdmin(String(b.credential||''));
        const onlineBefore=adminOnline().length;
        presence.clear();
        reloadVersion=Date.now().toString(36)+'-'+crypto.randomBytes(6).toString('hex');
        return json(res,200,{ok:true,version:reloadVersion,onlineBefore,totalAttempts:db.attempts.length});
      }catch(e){return json(res,e.code||401,{error:e.message});}}
    if(p==='/api/admin/attempt'&&req.method==='POST'){const b=await body(req);
      try{await requireAdmin(String(b.credential||''));
        const a=db.attempts.find(x=>x.id===String(b.id||''));
        if(!a)return json(res,404,{error:'Không tìm thấy lần làm'});
        const{userId,googleSub,deviceId,...pub}=a;
        return json(res,200,{ok:true,attempt:{...pub,authType:a.authType==='google'?'google':'guest',
          events:Array.isArray(a.events)?a.events:[],startedAt:a.startedAt||null,finishedAt:a.finishedAt||a.at}});
      }catch(e){return json(res,e.code||401,{error:e.message});}}
    if(p==='/api/presence'&&req.method==='POST'){const b=await body(req);
      const sess=readSession(req);
      const guestId=deviceIdOf(req,b)||(/^[A-Za-z0-9_-]{8,128}$/.test(String(b.id||''))?String(b.id):'');
      const id=sess?'google:'+sess.sub:guestId;
      const name=String(b.name||'Bạn học').trim().slice(0,40)||'Bạn học';
      if(!id)return json(res,400,{error:'Thiếu mã người dùng'});
      presence.set(id,{id,name:sess?sess.name:name,page:String(b.page||'Trang chủ').slice(0,80),at:Date.now(),authType:sess?'google':'guest',picture:sess?sess.picture:''});
      return json(res,200,{online:online(id)});}
    if(p==='/api/notifications'&&req.method==='GET'){
      const id=identityOf(req,null);
      if(!id)return json(res,200,{notifications:[]});
      pruneNotifications();
      const mine=privateNotifications.get(id)||[];
      privateNotifications.delete(id);
      const common=[];
      for(const n of broadcastNotifications){
        if(!n.seen.has(id)){n.seen.add(id);common.push(n);}
      }
      const notifications=[...mine,...common].sort((a,b)=>a.at-b.at)
        .map(n=>({id:n.id,kind:n.kind,message:n.message,at:n.at}));
      return json(res,200,{notifications});}
    if(p==='/api/state'&&req.method==='GET'){
      const q={subject:u.searchParams.get('subject')||'',mode:u.searchParams.get('mode')||''};
      return json(res,200,{online:online(),leaderboard:leaderboard(q),totalAttempts:db.attempts.length});}
    if(p==='/api/attempts'&&req.method==='POST'){const b=await body(req);
      if(typeof b.score!=='number')return json(res,400,{error:'Thiếu dữ liệu bài làm'});
      const sess=readSession(req),dev=deviceIdOf(req,b);
      if(b.authType==='google'&&!sess)return json(res,401,{error:'Phiên Google đã hết hạn, đăng nhập lại để lưu lịch sử'});
      if(!sess&&!dev)return json(res,400,{error:'Thiếu mã thiết bị'});
      const a={id:crypto.randomUUID(),userId:sess?'google:'+sess.sub:dev,deviceId:sess?'':dev,
        name:sess?sess.name:(String(b.name||'Bạn học').trim().slice(0,40)||'Bạn học'),
        subject:String(b.subject||'Hóa học'),mode:String(b.mode||'demo'),modeLabel:String(b.modeLabel||'Đề demo'),
        authType:sess?'google':'guest',googleSub:sess?sess.sub:'',picture:sess?sess.picture:'',
        score:Math.max(0,Math.min(10,Number(b.score))),correct:+b.correct||0,wrong:+b.wrong||0,blank:+b.blank||0,
        total:+b.total||0,durationSec:Math.max(0,Math.round(+b.durationSec||0)),at:Date.now(),
        startedAt:+b.startedAt||null,finishedAt:+b.finishedAt||Date.now(),
        events:Array.isArray(b.events)?b.events.slice(0,3000).map(e=>({t:Math.max(0,Math.round(+(e.t??e.sec)||0)),
          type:String(e.type||e.kind||'answer').slice(0,20),q:Number.isInteger(e.q)?e.q:null,
          value:String(e.value??'').slice(0,80),from:String(e.from??'').slice(0,80),
          label:String(e.label||e.text||'').slice(0,200)})):[],
        detail:(b.detail&&typeof b.detail==='object')?b.detail:[]};
      db.attempts.push(a);save();
      presence.set(a.userId,{id:a.userId,name:a.name,page:'Vừa nộp bài',at:Date.now(),authType:a.authType,picture:a.picture});
      return json(res,201,{attempt:summary(a),leaderboard:leaderboard({subject:a.subject,mode:a.mode})});}
    if(p==='/api/attempts'&&req.method==='GET'){
      const sess=readSession(req),dev=deviceIdOf(req,null);
      const mode=u.searchParams.get('mode')||'',subject=u.searchParams.get('subject')||'';
      const limit=Math.min(200,Math.max(1,+u.searchParams.get('limit')||100));
      if(!sess&&!dev)return json(res,200,{attempts:[]});
      return json(res,200,{attempts:db.attempts.filter(a=>ownsAttempt(a,sess,dev)&&(!mode||a.mode===mode)&&(!subject||a.subject===subject)).sort((a,b)=>b.at-a.at).slice(0,limit).map(summary)});}
    const m=p.match(/^\/api\/attempts\/([\w-]+)$/);
    if(m&&req.method==='GET'){const a=db.attempts.find(x=>x.id===m[1]);
      if(!a||!ownsAttempt(a,readSession(req),deviceIdOf(req,null)))return json(res,404,{error:'Không tìm thấy lần làm'});
      const{userId,googleSub,deviceId,...pub}=a;
      return json(res,200,{attempt:{...pub,events:Array.isArray(a.events)?a.events:[],startedAt:a.startedAt||null,finishedAt:a.finishedAt||a.at}});}
    if(p.startsWith('/api/'))return json(res,404,{error:'Không có API này'});
    let file=p==='/'?path.join(PUB,'index.html'):path.join(PUB,p);
    if(p==='/questions.json')file=path.join(ROOT,'data','questions.json');
    if(!file.startsWith(ROOT)||!fs.existsSync(file)||fs.statSync(file).isDirectory())return send(res,404,'text/plain; charset=utf-8','Không tìm thấy trang');
    if(file===path.join(PUB,'index.html')){
      let html=fs.readFileSync(file,'utf8');
      const embedded='<script>window.__OVERRIDES__='+JSON.stringify(overrides).replace(/</g,'\\u003c')+';</'+'script>\n';
      html=html.replace('<script>\n"use strict";',embedded+'<script>\n"use strict";');
      return send(res,200,MIME['.html'],html);
    }
    send(res,200,MIME[path.extname(file)]||'application/octet-stream',fs.readFileSync(file));
  }catch(e){json(res,500,{error:'Lỗi máy chủ: '+e.message})}
});
loadOverridesFromGitHub().finally(()=>server.listen(PORT,'0.0.0.0',()=>{
  console.log('Ôn tập các môn đang chạy tại http://localhost:'+PORT);
  for(const list of Object.values(os.networkInterfaces()))for(const n of list||[])
    if(n.family==='IPv4'&&!n.internal)console.log('Chia sẻ trong mạng LAN: http://'+n.address+':'+PORT);
  console.log('Muốn bạn bè ngoài mạng vào được: triển khai thư mục này lên host Node công khai (xem README.md).');
}));
