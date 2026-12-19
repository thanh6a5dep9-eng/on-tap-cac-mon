const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto');
const PORT=process.env.PORT||3000,GOOGLE_CLIENT_ID=String(process.env.GOOGLE_CLIENT_ID||'').trim(),ROOT=__dirname,PUB=path.join(ROOT,'public'),DBF=path.join(ROOT,'data','db.json');
let db={attempts:[]};
try{db=JSON.parse(fs.readFileSync(DBF,'utf8'))}catch(e){}
if(!Array.isArray(db.attempts))db.attempts=[];
const presence=new Map();
function save(){fs.mkdirSync(path.dirname(DBF),{recursive:true});const t=DBF+'.tmp';fs.writeFileSync(t,JSON.stringify(db,null,2));fs.renameSync(t,DBF)}
function send(res,code,type,body){res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body)}
function json(res,code,obj){send(res,code,'application/json; charset=utf-8',JSON.stringify(obj))}
function body(req){return new Promise((resolve,reject)=>{let s='';req.on('data',c=>{s+=c;if(s.length>5e6)req.destroy()});req.on('end',()=>{try{resolve(s?JSON.parse(s):{})}catch(e){reject(e)}})})}
function online(){const now=Date.now();for(const[k,v]of presence)if(now-v.at>30000)presence.delete(k);return[...presence.values()].sort((a,b)=>a.name.localeCompare(b.name,'vi'))}
function summary(a){const{detail,events,...rest}=a;return{...rest,authType:rest.authType==='google'?'google':'guest',hasTimeline:Array.isArray(events)&&events.length>0}}
function leaderboard(q){
  let list=db.attempts.filter(a=>(!q.subject||a.subject===q.subject)&&(!q.mode||a.mode===q.mode));
  const best=new Map();
  for(const a of list){const who=(a.authType==='google'&&a.googleSub)?'google:'+a.googleSub:a.userId;const k=who+'|'+a.subject+'|'+a.mode;const old=best.get(k);
    if(!old||a.score>old.score||(a.score===old.score&&(a.durationSec<old.durationSec||(a.durationSec===old.durationSec&&a.at<old.at))))best.set(k,a)}
  return[...best.values()].sort((a,b)=>b.score-a.score||a.durationSec-b.durationSec||a.at-b.at).slice(0,50).map(summary);
}
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const server=http.createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,'http://x'),p=decodeURIComponent(u.pathname);
    if(p==='/api/config'&&req.method==='GET')return json(res,200,{googleClientId:GOOGLE_CLIENT_ID});
    if(p==='/api/auth/google'&&req.method==='POST'){const b=await body(req);
      if(!GOOGLE_CLIENT_ID)return json(res,503,{error:'Đăng nhập Google chưa được cấu hình trên máy chủ'});
      const credential=String(b.credential||'');
      if(!credential)return json(res,400,{error:'Thiếu mã đăng nhập Google'});
      let info;
      try{const r=await fetch('https://oauth2.googleapis.com/tokeninfo?id_token='+encodeURIComponent(credential));
        info=await r.json().catch(()=>null);
        if(!r.ok||!info)throw new Error('tokeninfo');
      }catch(e){return json(res,401,{error:'Không xác minh được đăng nhập Google, thử lại sau'});}
      const issOk=info.iss==='accounts.google.com'||info.iss==='https://accounts.google.com';
      if(info.aud!==GOOGLE_CLIENT_ID||!issOk||!info.sub||!(+info.exp*1000>Date.now()))
        return json(res,401,{error:'Mã đăng nhập Google không hợp lệ hoặc đã hết hạn'});
      return json(res,200,{profile:{sub:String(info.sub),name:String(info.name||'Bạn học').slice(0,60),picture:String(info.picture||'')}});}
    if(p==='/api/presence'&&req.method==='POST'){const b=await body(req);
      const id=String(b.id||'').slice(0,80),name=String(b.name||'Bạn học').trim().slice(0,40)||'Bạn học';
      if(!id)return json(res,400,{error:'Thiếu mã người dùng'});
      presence.set(id,{id,name,page:String(b.page||'Trang chủ').slice(0,80),at:Date.now(),authType:b.authType==='google'?'google':'guest',googleSub:b.authType==='google'?String(b.googleSub||'').slice(0,80):'',picture:String(b.picture||'').slice(0,500)});
      return json(res,200,{online:online()});}
    if(p==='/api/state'&&req.method==='GET'){
      const q={subject:u.searchParams.get('subject')||'',mode:u.searchParams.get('mode')||''};
      return json(res,200,{online:online(),leaderboard:leaderboard(q),totalAttempts:db.attempts.length,recentAttempts:[...db.attempts].sort((a,b)=>b.at-a.at).slice(0,100).map(summary)});}
    if(p==='/api/attempts'&&req.method==='POST'){const b=await body(req);
      if(!b.userId||!b.name||typeof b.score!=='number')return json(res,400,{error:'Thiếu dữ liệu bài làm'});
      const a={id:crypto.randomUUID(),userId:String(b.userId).slice(0,80),name:String(b.name).trim().slice(0,40),
        subject:String(b.subject||'Hóa học'),mode:String(b.mode||'demo'),modeLabel:String(b.modeLabel||'Đề demo'),
        authType:b.authType==='google'?'google':'guest',googleSub:b.authType==='google'?String(b.googleSub||'').slice(0,80):'',picture:String(b.picture||'').slice(0,500),
        score:Math.max(0,Math.min(10,Number(b.score))),correct:+b.correct||0,wrong:+b.wrong||0,blank:+b.blank||0,
        total:+b.total||0,durationSec:Math.max(0,Math.round(+b.durationSec||0)),at:Date.now(),
        startedAt:+b.startedAt||null,finishedAt:+b.finishedAt||Date.now(),
        events:Array.isArray(b.events)?b.events.slice(0,3000).map(e=>({t:Math.max(0,Math.round(+(e.t??e.sec)||0)),
          type:String(e.type||e.kind||'answer').slice(0,20),q:Number.isInteger(e.q)?e.q:null,
          value:String(e.value??'').slice(0,80),from:String(e.from??'').slice(0,80),
          label:String(e.label||e.text||'').slice(0,200)})):[],
        detail:(b.detail&&typeof b.detail==='object')?b.detail:[]};
      db.attempts.push(a);save();
      presence.set(a.userId,{id:a.userId,name:a.name,page:'Vừa nộp bài',at:Date.now(),authType:a.authType,googleSub:a.googleSub,picture:a.picture});
      return json(res,201,{attempt:summary(a),leaderboard:leaderboard({subject:a.subject,mode:a.mode})});}
    if(p==='/api/attempts'&&req.method==='GET'){
      const uid=u.searchParams.get('userId')||'',mode=u.searchParams.get('mode')||'',name=(u.searchParams.get('name')||'').toLowerCase(),subject=u.searchParams.get('subject')||'';
      const limit=Math.min(200,Math.max(1,+u.searchParams.get('limit')||100));
      return json(res,200,{attempts:db.attempts.filter(a=>(!uid||a.userId===uid)&&(!mode||a.mode===mode)&&(!subject||a.subject===subject)&&(!name||a.name.toLowerCase().includes(name))).sort((a,b)=>b.at-a.at).slice(0,limit).map(summary)});}
    const m=p.match(/^\/api\/attempts\/([\w-]+)$/);
    if(m&&req.method==='GET'){const a=db.attempts.find(x=>x.id===m[1]);return a?json(res,200,{attempt:{...a,events:Array.isArray(a.events)?a.events:[],startedAt:a.startedAt||null,finishedAt:a.finishedAt||a.at}}):json(res,404,{error:'Không tìm thấy lần làm'});}
    if(p.startsWith('/api/'))return json(res,404,{error:'Không có API này'});
    let file=p==='/'?path.join(PUB,'index.html'):path.join(PUB,p);
    if(p==='/questions.json')file=path.join(ROOT,'data','questions.json');
    if(!file.startsWith(ROOT)||!fs.existsSync(file)||fs.statSync(file).isDirectory())return send(res,404,'text/plain; charset=utf-8','Không tìm thấy trang');
    send(res,200,MIME[path.extname(file)]||'application/octet-stream',fs.readFileSync(file));
  }catch(e){json(res,500,{error:'Lỗi máy chủ: '+e.message})}
});
server.listen(PORT,'0.0.0.0',()=>{
  console.log('Ôn tập các môn đang chạy tại http://localhost:'+PORT);
  for(const list of Object.values(os.networkInterfaces()))for(const n of list||[])
    if(n.family==='IPv4'&&!n.internal)console.log('Chia sẻ trong mạng LAN: http://'+n.address+':'+PORT);
  console.log('Muốn bạn bè ngoài mạng vào được: triển khai thư mục này lên host Node công khai (xem README.md).');
});
