import * as THREE from 'three';import {Reflector} from 'three/addons/objects/Reflector.js';
const $=i=>document.getElementById(i),sock=io(window.SERVER_URL||undefined,{reconnectionDelayMax:4000}),keys={};
const touch=matchMedia('(pointer:coarse)').matches,joy={x:0,y:0};
let settings,map,state,me,monsterId,playing=false,yaw=Math.PI,pitch=0,AC,cry,shake=0,beat=0;
$('code').value=new URLSearchParams(location.search).get('room')||'';
const audio=()=>{AC??=new AudioContext();AC.resume();};
$('create').onclick=()=>{audio();sock.emit('create',$('name').value);};
$('join').onclick=()=>{audio();sock.emit('join',{code:$('code').value,name:$('name').value});};
$('start').onclick=()=>sock.emit('start');$('want096').onchange=e=>sock.emit('want096',e.target.checked);
const fields={maxPlayers:['Max players',1,8,1],difficulty:['Difficulty',['easy','normal','nightmare']],speed:['Monster speed',.5,2,.1],sensitivity:['Sound sensitivity',.2,3,.1],timer:['Timer (seconds)',120,1800,60],darkness:['Darkness',0,1,.05],itemCopies:['Copies of each item',1,2,1],sharedItems:['Shared items'],human096:['Player-controlled monster']};
for(const[k,[label,a,b,st]]of Object.entries(fields)){
 const e=document.createElement(Array.isArray(a)?'select':'input');e.id=k;
 if(Array.isArray(a))a.forEach(v=>e.add(new Option(v)));else if(a===undefined)e.type='checkbox';else Object.assign(e,{type:'range',min:a,max:b,step:st});
 const l=document.createElement('label'),o=document.createElement('output');l.append(label+' ',e,o);$('settings').append(l);
 e.onchange=()=>sock.emit('settings',Object.fromEntries(Object.keys(fields).map(k=>[k,$(k).type==='checkbox'?$(k).checked:$(k).value])));
}
sock.on('lobby',d=>{audio();$('entry').hidden=true;$('room').hidden=false;$('title').textContent='Room '+d.code;
 $('invite').onclick=()=>navigator.clipboard?.writeText((window.SERVER_URL||location.origin)+'?room='+d.code);
 $('list').replaceChildren(...d.players.map(p=>Object.assign(document.createElement('li'),{textContent:p.name+(p.id===d.host?' (host)':'')+(p.want096?' (wants monster)':'')})));
 for(const k in fields){const e=$(k);e.disabled=d.host!==sock.id;if(e.type==='checkbox')e.checked=d.settings[k];else e.value=d.settings[k];e.nextSibling.textContent=e.type==='range'?e.value:'';}
 $('start').hidden=d.host!==sock.id;});
let tm;const say=t=>{$('msg').textContent=t;clearTimeout(tm);tm=setTimeout(()=>$('msg').textContent='',4000);};
sock.on('msg',say);
const renderer=new THREE.WebGLRenderer({antialias:!touch,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,touch?1.25:2));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=!touch;
renderer.toneMapping=THREE.ACESFilmicToneMapping;document.body.prepend(renderer.domElement);
const cam=new THREE.PerspectiveCamera(75,innerWidth/innerHeight,.05,60);cam.rotation.order='YXZ';
addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
function tex(base,planks){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,256,256);
 for(let i=0;i<5000;i++){g.fillStyle=`rgba(${Math.random()<.5?0:255},0,0,.07)`;g.fillRect(Math.random()*256,Math.random()*256,2,planks?14:3);}
 if(planks){g.fillStyle='#0008';for(let x=0;x<256;x+=32)g.fillRect(x,0,2,256);}
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;return t;}
const mat=(c,p)=>{const t=tex(c,p);return new THREE.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:2,roughness:.85});};
const M={wall:mat('#6b6356'),floor:mat('#4a3526',true),wood:mat('#3b2416',true),skin:mat('#cfc8bd'),dark:new THREE.MeshBasicMaterial({color:0}),iron:new THREE.MeshStandardMaterial({color:0x555555,metalness:.8,roughness:.4})};
let scene,monster,doorMeshes=[],others={},lamps=[];
function box(w,h,d,m,x,y,z,parent=scene){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o;}
function limb(len,r,parent,x,y){const g=new THREE.Group();g.position.set(x,y,0);const o=new THREE.Mesh(new THREE.CapsuleGeometry(r,len,4,8),M.skin);o.position.y=-len/2;o.castShadow=true;g.add(o);
 const j=new THREE.Mesh(new THREE.SphereGeometry(r*1.6),M.skin);j.position.y=-len;g.add(j);parent.add(g);return g;}
function makeMonster(){const g=new THREE.Group(),u=g.userData;
 for(const s of[-1,1]){const leg=limb(.75,.055,g,s*.13,1.55);limb(.75,.04,leg,0,-.75);u['leg'+s]=leg;
  const arm=limb(.85,.045,g,s*.27,2.25);const fore=limb(.85,.035,arm,0,-.85);u['arm'+s]=arm;u['fore'+s]=fore;
  for(let f=-2;f<3;f++)limb(.22,.008,fore,f*.025,-.87).rotation.z=f*.12;}
 limb(.7,.11,g,0,2.3);for(let i=0;i<6;i++){const r=new THREE.Mesh(new THREE.TorusGeometry(.16-i*.008,.018,5,16),M.skin);r.rotation.x=Math.PI/2;r.position.y=2.15-i*.09;r.scale.y=.7;g.add(r);}
 const head=new THREE.Mesh(new THREE.SphereGeometry(.17,20,16),M.skin);head.scale.y=1.4;head.position.y=2.52;g.add(head);
 for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.035),M.dark);e.position.set(s*.065,2.57,-.15);g.add(e);box(.012,.16,.005,M.dark,s*.065,2.47,-.168,g);}
 u.mouth=new THREE.Mesh(new THREE.SphereGeometry(.06),M.dark);u.mouth.position.set(0,2.38,-.14);g.add(u.mouth);return g;}
function build(){
 scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x070a12,.04+settings.darkness*.08);lamps=[];others={};doorMeshes=[];
 scene.add(new THREE.HemisphereLight(0x52698f,0x120c08,1.6-settings.darkness*1.3));
 const moon=new THREE.DirectionalLight(0x8fa8d8,1.2-settings.darkness*.7);moon.position.set(30,14,-6);moon.target.position.set(10,0,8);moon.castShadow=true;
 Object.assign(moon.shadow.camera,{left:-15,right:15,top:15,bottom:-15});scene.add(moon,moon.target);
 for(const f of[0,1]){const y=f*3.2;box(20,.1,16,M.floor,10,y-.05,8);
  for(const[x,z]of[[4,8],[14,4],[14,12]]){const l=new THREE.PointLight(0xffb367,8,9,2);l.position.set(x,y+2.6,z);scene.add(l);lamps.push(l);}}
 box(20,.1,16,M.wall,10,6.4,8);
 for(const w of map.walls)box(w.w,3.1,w.d,M.wall,w.x+w.w/2,w.f*3.2+1.55,w.z+w.d/2);
 for(const s of map.spots){const y=s.f*3.2;s.kind==='bed'?(box(1.1,.25,2,M.wood,s.x,y+.6,s.z),box(1,.15,1.9,M.wall,s.x,y+.8,s.z)):box(1,2.2,.8,M.wood,s.x,y+1.1,s.z);}
 for(const d of map.drawers){box(.8,.9,.5,M.wood,d.x,d.f*3.2+.45,d.z);box(.2,.04,.04,M.iron,d.x,d.f*3.2+.65,d.z+.27);}
 for(const c of map.creaks)box(1,.02,.35,M.wood,c.x,c.f*3.2+.01,c.z);
 for(const t of map.traps){const o=new THREE.Mesh(new THREE.TorusGeometry(.25,.03,4,14),M.iron);o.rotation.x=Math.PI/2;o.position.set(t.x,t.f*3.2+.04,t.z);scene.add(o);}
 for(let i=0;i<8;i++)box(1.6,.2,.3,M.wood,1.5,i*.2+.1,15.4-i*.25);
 box(1.6,2.4,.1,M.iron,map.exit.x,1.2,map.exit.z);
 const mir=new Reflector(new THREE.PlaneGeometry(2,2.6),{textureWidth:touch?256:512,textureHeight:touch?256:512,color:0x777777});mir.position.set(map.mirror.x,1.5,map.mirror.z);mir.rotation.y=-Math.PI/2;scene.add(mir);
 monster=makeMonster();scene.add(monster);
}
function sound(type,f0,dur,vol,pos){if(!AC)return;const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f0,AC.currentTime);o.frequency.exponentialRampToValueAtTime(f0*.6,AC.currentTime+dur);
 g.gain.setValueAtTime(vol,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+dur);let n=g;
 if(pos){n=new PannerNode(AC,{panningModel:'HRTF',refDistance:2,positionX:pos.x,positionY:pos.f*3.2+1.5,positionZ:pos.z});g.connect(n);}
 o.connect(g);n.connect(AC.destination);o.start();o.stop(AC.currentTime+dur);}
sock.on('start',d=>{({map,settings}=d);monsterId=d.monster;state=null;yaw=Math.PI;pitch=0;build();playing=true;$('menu').hidden=true;document.body.classList.add('ingame');
 say(monsterId===sock.id?'You are the weeping one. Wait to be seen.':'Find the fuse, key and crowbar.');});
sock.on('state',s=>{state=s;});sock.on('creak',p=>sound('square',p.breach?70:140,p.breach?.8:.3,.3,p));
sock.on('scream',()=>{[620,655,930].forEach(f=>sound('sawtooth',f,3,.12,state?.m));shake=1;});
sock.on('dead',()=>{shake=2;[90,777,1190].forEach(f=>sound('sawtooth',f,1.2,.3));say('It found you.');$('fx').style.background='#400';setTimeout(()=>$('fx').style.background='',900);});
sock.on('over',t=>{playing=false;document.exitPointerLock?.();document.body.classList.remove('ingame');$('menu').hidden=false;say(t);});
renderer.domElement.onclick=()=>{audio();if(!touch)renderer.domElement.requestPointerLock?.();};
addEventListener('mousemove',e=>{if(!document.pointerLockElement)return;yaw-=e.movementX*.002;pitch=Math.max(-1.4,Math.min(1.4,pitch-e.movementY*.002));});
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyE'&&!e.repeat&&playing)sock.emit('use');});addEventListener('keyup',e=>keys[e.code]=false);
setInterval(()=>{if(playing)sock.emit('input',{yaw,pitch,fw:joy.y||!!keys.KeyW-!!keys.KeyS,st:joy.x||!!keys.KeyD-!!keys.KeyA,sprint:!!keys.ShiftLeft,crouch:!!keys.KeyC});},50);
setInterval(()=>{if(playing&&state?.m.state==='weeping'){sound('sine',420+Math.random()*120,.9,.25,state.m);setTimeout(()=>sound('sine',380,.5,.18,state?.m),500);}},1700);
renderer.setAnimationLoop(t=>{
 if(!scene||!state)return;const m=state.m,isM=monsterId===sock.id;me=isM?m:state.players[sock.id];if(!me)return;
 const rage=m.state==='rage',u=monster.userData,y=me.f*3.2+(isM?2.5:me.hidden?.7:me.crouch?1:1.6);
 shake*=.96;const hunted=m.targets.includes(sock.id),j=shake*.05+(rage&&hunted?.02:0);
 cam.position.lerp(new THREE.Vector3(me.x,y,me.z),.4);cam.position.x+=(Math.random()-.5)*j;cam.position.y+=(Math.random()-.5)*j;cam.rotation.set(pitch,yaw,0);
 monster.visible=!isM;monster.position.lerp(new THREE.Vector3(m.x,m.f*3.2,m.z),.35);monster.rotation.y=m.yaw;
 for(const s of[-1,1]){const walk=Math.sin(t*(rage?.018:.004)+s*1.6);u['leg'+s].rotation.x=walk*(rage?.8:.25);
  // weeping: forearms fold up over the face
  u['arm'+s].rotation.set(rage?1.3+walk*.6:.75,0,rage?s*.3:-s*.12);u['fore'+s].rotation.x=rage?.3:2;}
 monster.rotation.z=m.state==='triggered'?Math.sin(t*.07)*.1:Math.sin(t*.002)*.03;u.mouth.scale.y=m.state==='weeping'?.4:3.5;
 for(const[id,p]of Object.entries(state.players)){if(id===sock.id)continue;
  if(!others[id]){others[id]=new THREE.Mesh(new THREE.CapsuleGeometry(.25,1,4,8),M.wall);scene.add(others[id]);}
  others[id].visible=p.alive&&!p.out&&!p.hidden;others[id].position.set(p.x,p.f*3.2+(p.crouch?.55:.8),p.z);}
 for(const id in others)if(!state.players[id])others[id].visible=false;
 state.doors.forEach((d,i)=>{doorMeshes[i]??=box(d.w,2.6,d.d,M.wood,d.x+d.w/2,d.f*3.2+1.3,d.z+d.d/2);doorMeshes[i].visible=!d.open;});
 lamps.forEach((l,i)=>l.intensity=Math.random()<(rage?.2:.02)?.5:7+Math.sin(t*.01+i));
 if(AC){const L=AC.listener,f=[-Math.sin(yaw),0,-Math.cos(yaw)];
  if(L.positionX){L.positionX.value=me.x;L.positionY.value=y;L.positionZ.value=me.z;L.forwardX.value=f[0];L.forwardZ.value=f[2];}else{L.setPosition(me.x,y,me.z);L.setOrientation(...f,0,1,0);}}
 const d=Math.hypot(m.x-me.x,m.z-me.z);
 if(!isM&&me.alive&&d<7&&m.f===me.f&&t>beat){beat=t+300+d*100;sound('sine',60,.2,.5);}
 renderer.toneMappingExposure=+$('bright').value;
 $('fx').style.boxShadow=`inset 0 0 ${hunted?260:180}px ${hunted?110:60}px ${hunted?'#300':'#000'}`;
 $('hud').textContent=`Time ${state.t}s\n`+(isM?(rage?'Rampage: hunt whoever saw you':m.state)+'\nE at the stairs changes floor':`Noise ${'▮'.repeat(Math.ceil(me.noise*6))}\nItems: ${me.inv.join(', ')||'none'}`+(me.alive?'':'\nYou are dead'));
 renderer.render(scene,cam);
});

// touch: left half is a floating stick, right half turns the view
let move=null,look=null;const cv=renderer.domElement;
cv.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;cv.setPointerCapture(e.pointerId);
 const p={id:e.pointerId,x:e.clientX,y:e.clientY};if(e.clientX<innerWidth/2)move??=p;else look??=p;});
cv.addEventListener('pointermove',e=>{
 if(e.pointerId===move?.id){const x=(e.clientX-move.x)/50,y=(move.y-e.clientY)/50,l=Math.max(1,Math.hypot(x,y));
  joy.x=Math.abs(x)<.2?0:x/l;joy.y=Math.abs(y)<.2?0:y/l;}
 if(e.pointerId===look?.id){yaw-=(e.clientX-look.x)*.005;pitch=Math.max(-1.4,Math.min(1.4,pitch-(e.clientY-look.y)*.005));look.x=e.clientX;look.y=e.clientY;}});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{if(e.pointerId===move?.id){move=null;joy.x=joy.y=0;}if(e.pointerId===look?.id)look=null;});
const on=(id,f)=>$(id).addEventListener('pointerdown',e=>{e.preventDefault();f(e);});
on('bUse',()=>{if(playing)sock.emit('use');});
on('bCrouch',()=>{keys.KeyC=!keys.KeyC;$('bCrouch').classList.toggle('down',keys.KeyC);});
on('bRun',()=>keys.ShiftLeft=true);
for(const n of['pointerup','pointercancel','pointerleave'])$('bRun').addEventListener(n,()=>keys.ShiftLeft=false);
const reset=()=>{joy.x=joy.y=0;move=look=null;for(const k in keys)keys[k]=false;$('bCrouch').classList.remove('down');};
document.addEventListener('visibilitychange',()=>{reset();if(!document.hidden)AC?.resume();});
sock.on('connect_error',e=>say('Sunucuya bağlanılamadı: '+e.message));
sock.on('disconnect',()=>{playing=false;reset();document.body.classList.remove('ingame');$('menu').hidden=false;$('entry').hidden=false;$('room').hidden=true;say('Bağlantı koptu. Odaya yeniden katıl.');});
