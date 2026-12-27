import express from 'express';import http from 'http';import {Server} from 'socket.io';
const app=express(),srv=http.createServer(app),io=new Server(srv,{cors:{origin:'*'},pingTimeout:30000});
app.use(express.static('www',{dotfiles:'allow'}));app.get('/health',(q,res)=>res.send('ok'));
const R=(x,z,w,d,f)=>({x,z,w,d,f});
const walls=[],doors=[];
for(const f of[0,1]){
 walls.push(R(0,0,20,.3,f),R(0,15.7,20,.3,f),R(0,0,.3,16,f),R(19.7,0,.3,16,f),
  R(8,0,.3,3,f),R(8,5,.3,6,f),R(8,13,.3,3,f),R(8,8,5,.3,f),R(15,8,5,.3,f));
 doors.push(R(8,3,.3,2,f),R(8,11,.3,2,f),R(13,8,2,.3,f));
}
const spots=[[1,1,0,'closet'],[18.8,1,0,'bed'],[18.8,14.8,0,'closet'],[1,7,1,'bed'],[12,1,1,'closet'],[18.8,9,1,'bed']].map(([x,z,f,kind])=>({x,z,f,kind}));
const drawers=[[5,.8,0],[14,.8,0],[19,12,0],[10,15,0],[.8,10,1],[16,.8,1],[10,9,1],[18,15,1]].map(([x,z,f])=>({x,z,f}));
const creaks=[[4,5,0],[8,4,0],[14,11,0],[3,12,1],[14,8,1],[11,3,1]].map(([x,z,f])=>({x,z,f}));
const traps=[[11,12,0],[5,9,1],[16,4,1]].map(([x,z,f])=>({x,z,f}));
const MAP={walls,spots,drawers,creaks,traps,stairs:{x:1.5,z:14.5},exit:{x:4,z:15.6,f:0},mirror:{x:19.6,z:4,f:0}};
const rooms={},DIFF={easy:.8,normal:1,nightmare:1.25};
const DEF={maxPlayers:8,human096:false,difficulty:'normal',speed:1,sensitivity:1,timer:600,darkness:.5,itemCopies:1,sharedItems:true};
const num=(v,a,b,d)=>Number.isFinite(+v)?Math.min(b,Math.max(a,+v)):d;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const hit=(x,z,f,r,rects)=>rects.some(w=>w.f===f&&Math.hypot(x-Math.max(w.x,Math.min(x,w.x+w.w)),z-Math.max(w.z,Math.min(z,w.z+w.d)))<r);
const solid=g=>walls.concat(g.doors.filter(d=>!d.open));
function los(g,a,b){const n=Math.ceil(dist(a,b)/.15),s=solid(g);for(let i=1;i<n;i++)if(hit(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,a.f,.02,s))return false;return true;}
function move(g,e,dx,dz){const s=solid(g);if(!hit(e.x+dx,e.z,e.f,.3,s))e.x+=dx;if(!hit(e.x,e.z+dz,e.f,.3,s))e.z+=dz;}
// BFS on a half-metre grid; closed doors are passable because the monster breaches them
function path(a,b){const W=40,H=32,id=(x,z)=>z*W+x,cl=(v,m)=>Math.max(0,Math.min(m,Math.floor(v*2)));
 const s=id(cl(a.x,39),cl(a.z,31)),t=id(cl(b.x,39),cl(b.z,31)),prev=new Map([[t,t]]),q=[t];
 for(const c of q){if(c===s)break;const x=c%W,z=c/W|0;for(const[i,j]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=x+i,v=z+j,n=id(u,v);
  if(u<0||v<0||u>=W||v>=H||prev.has(n)||(n!==s&&hit(u/2+.25,v/2+.25,a.f,.24,walls)))continue;prev.set(n,c);q.push(n);}}
 const n=prev.get(s);return n===undefined||n===t?b:{x:(n%W)/2+.25,z:(n/W|0)/2+.25};}
const lobby=r=>io.to(r.code).emit('lobby',{code:r.code,host:r.host,settings:r.settings,players:[...r.players].map(([id,p])=>({id,name:p.name,want096:p.want096}))});
function start(r){
 const S=r.settings,ids=[...r.players.keys()];
 const human=S.human096&&ids.length>1?ids.find(i=>r.players.get(i).want096):null;
 const g={t:S.timer,doors:doors.map(d=>({...d,open:false,hp:3})),players:{},items:drawers.map(()=>null),noises:[],shared:new Set(),
  m:{x:16,z:12,f:1,yaw:0,state:'weeping',t:0,targets:new Set(),human,wander:null}};
 const free=drawers.map((_,i)=>i).sort(()=>Math.random()-.5);
 for(const it of['photo',...Array(S.itemCopies).fill(['fuse','key','crowbar']).flat()])if(free.length)g.items[free.pop()]=it;
 ids.filter(i=>i!==human).forEach((i,n)=>g.players[i]={x:3+n%4,z:2+(n>>2),f:0,yaw:Math.PI,pitch:0,alive:true,out:false,hidden:null,inv:new Set(),noise:0,stuck:0,drag:0,in:{}});
 if(human)g.m.in={};
 r.game=g;io.to(r.code).emit('start',{map:MAP,settings:S,monster:human});
}
function interact(r,id){
 const g=r.game,p=g.players[id];if(!p||!p.alive||p.out)return;
 if(p.hidden!==null){p.hidden=null;return;}
 const near=o=>o.f===p.f&&dist(o,p)<1.4,say=t=>io.to(id).emit('msg',t);
 const s=spots.findIndex(near);
 if(s>=0){if(Object.values(g.players).some(o=>o.hidden===s))return say('Someone is already in there.');p.hidden=s;p.x=spots[s].x;p.z=spots[s].z;return;}
 const i=drawers.findIndex(near);
 if(i>=0){const it=g.items[i];g.noises.push({x:p.x,z:p.z,f:p.f,v:.5});if(!it)return say('Empty.');g.items[i]=null;
  if(it==='photo'){g.m.targets.add(id);enrage(r);return say('A photograph. You saw its face.');}
  (r.settings.sharedItems?g.shared:p.inv).add(it);return say('Found the '+it+'.');}
 const d=g.doors.find(d=>d.f===p.f&&Math.hypot(d.x+d.w/2-p.x,d.z+d.d/2-p.z)<1.6);
 if(d){if(d.hp<=0)return;if(d.open&&hit(p.x,p.z,p.f,.3,[d]))return;d.open=!d.open;g.noises.push({x:p.x,z:p.z,f:p.f,v:.6});return;}
 if(Math.hypot(p.x-1.5,p.z-14.5)<1.5){p.f=1-p.f;return;}
 if(near(MAP.exit)){const inv=r.settings.sharedItems?g.shared:p.inv,miss=['fuse','key','crowbar'].filter(k=>!inv.has(k));
  if(miss.length)return say('The exit needs: '+miss.join(', '));p.out=true;return say('You escaped.');}
}
function enrage(r){const m=r.game.m;if(m.state==='weeping'){m.state='triggered';m.t=r.settings.difficulty==='nightmare'?3:5;io.to(r.code).emit('scream');}}
function tick(r,dt){
 const g=r.game,m=g.m,S=r.settings,k=S.speed*DIFF[S.difficulty];g.t-=dt;
 for(const[id,p]of Object.entries(g.players)){
  if(!p.alive||p.out)continue;
  const i=p.in;p.yaw=num(i.yaw,-1e4,1e4,p.yaw);p.pitch=num(i.pitch,-1.5,1.5,0);p.crouch=!!i.crouch;p.noise=Math.max(0,p.noise-dt*2);p.stuck-=dt;
  const fw=num(i.fw,-1,1,0),st=num(i.st,-1,1,0),len=Math.hypot(fw,st);
  if(len&&p.hidden===null&&p.stuck<=0){
   const v=(p.crouch?1.2:i.sprint?3.8:2.3)*dt/len,s=Math.sin(p.yaw),c=Math.cos(p.yaw);
   move(g,p,(-s*fw+c*st)*v,(-c*fw-s*st)*v);
   let n=p.crouch?.08:i.sprint?1:.4;
   if(!p.crouch&&creaks.some(o=>o.f===p.f&&dist(o,p)<.7)){n=1.3;if(p.noise<1)io.to(r.code).emit('creak',{x:p.x,z:p.z,f:p.f});}
   p.noise=Math.max(p.noise,n);if(n>.3)g.noises.push({x:p.x,z:p.z,f:p.f,v:n*S.sensitivity});
   const tr=traps.findIndex(o=>o.f===p.f&&dist(o,p)<.5);
   if(tr>=0&&p.trap!==tr){p.stuck=2.5;g.noises.push({x:p.x,z:p.z,f:p.f,v:3});io.to(id).emit('msg','A trap has your ankle.');}p.trap=tr;
  }
  // gaze: looking at the face, facing side, in range, unobstructed (directly or in the mirror)
  if(p.hidden===null){
   const sees=(t,via)=>{const dx=t.x-p.x,dz=t.z-p.z,dy=2.5-(p.crouch?1:1.6),l=Math.hypot(dx,dy,dz);
    return l<16&&(-Math.sin(p.yaw)*Math.cos(p.pitch)*dx+Math.sin(p.pitch)*dy-Math.cos(p.yaw)*Math.cos(p.pitch)*dz)/l>.975&&los(g,p,via||t);};
   const front=-Math.sin(m.yaw)*(p.x-m.x)-Math.cos(m.yaw)*(p.z-m.z)>0;
   let seen=m.f===p.f&&front&&sees(m);
   const M=MAP.mirror;
   if(p.f===M.f&&m.f===M.f){const v={x:2*M.x-m.x,z:m.z},u=(M.x-p.x)/(v.x-p.x),z=p.z+(v.z-p.z)*u;
    if(Math.abs(z-M.z)<1&&sees(v,{x:M.x-.1,z}))seen=true;}
   if(seen){m.targets.add(id);enrage(r);}
  }
 }
 const alive=Object.entries(g.players).filter(([,p])=>p.alive&&!p.out);
 for(const id of m.targets)if(!alive.some(a=>a[0]===id))m.targets.delete(id);
 m.t-=dt;if(m.state==='triggered'&&m.t<=0)m.state='rage';
 if(m.state==='rage'&&!m.targets.size)m.state='weeping';
 const rage=m.state==='rage';
 const target=rage?alive.filter(a=>m.targets.has(a[0])).map(a=>a[1]).sort((a,b)=>(a.f!==m.f)-(b.f!==m.f)||dist(a,m)-dist(b,m))[0]:null;
 let dx=0,dz=0,sp=(rage?4.2:.9)*k;
 if(m.state!=='triggered'){
  if(m.human){const i=m.in,fw=num(i.fw,-1,1,0),st=num(i.st,-1,1,0),l=Math.hypot(fw,st)||1;m.yaw=num(i.yaw,-1e4,1e4,m.yaw);
   dx=(-Math.sin(m.yaw)*fw+Math.cos(m.yaw)*st)/l;dz=(-Math.cos(m.yaw)*fw-Math.sin(m.yaw)*st)/l;if(!rage)sp=1.6*k;
  }else{
   let goal=target;
   if(!goal){const n=g.noises.filter(n=>n.v>=.8).sort((a,b)=>b.v-a.v)[0];if(n){m.wander=n;sp=1.6*k;}
    if(!m.wander||(m.wander.f===m.f&&dist(m,m.wander)<.6)){const s=drawers[Math.random()*drawers.length|0];m.wander={x:s.x,z:s.z,f:s.f};}goal=m.wander;}
   const to=goal.f!==m.f?{x:1.5,z:14.5}:goal;
   if(goal.f!==m.f&&dist(m,to)<1)m.f=goal.f;
   else{const w=dist(m,to)<.8?to:path(m,to),l=dist(m,w)||1;dx=(w.x-m.x)/l;dz=(w.z-m.z)/l;if(l>.05)m.yaw=Math.atan2(-dx,-dz);}
  }
 }
 move(g,m,dx*sp*dt,dz*sp*dt);
 if(m.human&&Math.hypot(m.x-1.5,m.z-14.5)<1.5&&m.in.use){m.f=1-m.f;}
 if(m.human)m.in.use=false;
 // door breaching
 const d=g.doors.find(d=>!d.open&&d.f===m.f&&Math.hypot(d.x+d.w/2-m.x,d.z+d.d/2-m.z)<1.2);
 if(d&&(dx||dz)){d.hp-=dt*(rage?2.5:.6);if(d.hp<=0){d.open=true;io.to(r.code).emit('creak',{x:m.x,z:m.z,f:m.f,breach:true});}}
 if(rage)for(const[id,p]of alive){
  if(!m.targets.has(id)||p.f!==m.f||dist(p,m)>1)continue;
  if(p.hidden!==null&&(p.drag+=dt)<3)continue; // tearing the hiding place open takes time
  p.alive=false;io.to(id).emit('dead');
 }
 g.noises=[];
 const left=Object.values(g.players),done=left.every(p=>!p.alive||p.out)||g.t<=0;
 const snap={t:g.t|0,m:{x:m.x,z:m.z,f:m.f,yaw:m.yaw,state:m.state,targets:[...m.targets]},doors:g.doors.map(d=>({x:d.x,z:d.z,w:d.w,d:d.d,f:d.f,open:d.open})),players:{}};
 for(const[id,p]of Object.entries(g.players))snap.players[id]={x:p.x,z:p.z,f:p.f,yaw:p.yaw,crouch:p.crouch,alive:p.alive,out:p.out,hidden:p.hidden!==null,noise:p.noise,inv:[...(S.sharedItems?g.shared:p.inv)]};
 io.to(r.code).emit('state',snap);
 if(done){io.to(r.code).emit('over',left.some(p=>p.out)?'Someone made it out.':'The house keeps you all.');r.game=null;lobby(r);}
}
setInterval(()=>{for(const r of Object.values(rooms))if(r.game)tick(r,.05);},50);
io.on('connection',s=>{
 let r=null;
 const join=(room,name)=>{r=room;r.players.set(s.id,{name:String(name||'Guest').slice(0,16),want096:false});s.join(r.code);lobby(r);};
 s.on('create',name=>{if(r)return;let c;do c=Math.random().toString(36).slice(2,7).toUpperCase();while(rooms[c]||c.length<5);
  rooms[c]={code:c,host:s.id,players:new Map(),settings:{...DEF},game:null};join(rooms[c],name);});
 s.on('join',d=>{if(r)return;const x=rooms[String(d?.code).toUpperCase()];
  if(!x||x.game||x.players.size>=x.settings.maxPlayers)return s.emit('msg','Room not found, full or already playing.');join(x,d.name);});
 s.on('settings',n=>{if(r?.host!==s.id||r.game||!n)return;const o=r.settings;r.settings={
  maxPlayers:Math.round(num(n.maxPlayers,Math.max(1,r.players.size),8,o.maxPlayers)),human096:!!n.human096,
  difficulty:Object.hasOwn(DIFF,n.difficulty)?n.difficulty:o.difficulty,speed:num(n.speed,.5,2,1),sensitivity:num(n.sensitivity,.2,3,1),
  timer:num(n.timer,120,1800,600),darkness:num(n.darkness,0,1,.5),itemCopies:Math.round(num(n.itemCopies,1,2,1)),sharedItems:!!n.sharedItems};lobby(r);});
 s.on('want096',v=>{const p=r?.players.get(s.id);if(p){p.want096=!!v;lobby(r);}});
 s.on('start',()=>{if(r?.host===s.id&&!r.game)start(r);});
 s.on('input',i=>{const g=r?.game;if(!g||!i)return;if(g.m.human===s.id)g.m.in={...i,use:g.m.in.use};else if(g.players[s.id])g.players[s.id].in=i;});
 s.on('use',()=>{const g=r?.game;if(!g)return;if(g.m.human===s.id)g.m.in.use=true;else interact(r,s.id);});
 s.on('disconnect',()=>{if(!r)return;r.players.delete(s.id);if(r.game){delete r.game.players[s.id];if(r.game.m.human===s.id)r.game.m.human=null;}
  if(!r.players.size)return delete rooms[r.code];if(r.host===s.id)r.host=r.players.keys().next().value;lobby(r);});
});
srv.listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
