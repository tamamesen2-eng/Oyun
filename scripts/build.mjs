import fs from 'fs';
const app=process.argv.includes('--app'),url=(process.env.SERVER_URL||'').replace(/\/+$/,'');
if(app&&!url.startsWith('https://')){console.error('SERVER_URL=https://... tanımla');process.exit(1);}
fs.rmSync('www',{recursive:true,force:true});
fs.cpSync('public','www',{recursive:true});
fs.writeFileSync('www/config.js',`window.SERVER_URL=${JSON.stringify(app?url:'')};`);
for(const[a,b]of[['three/build/three.module.js','three/build/three.module.js'],['three/examples/jsm/objects/Reflector.js','three/examples/jsm/objects/Reflector.js'],['socket.io/client-dist/socket.io.min.js','vendor/socket.io.min.js']])
 fs.cpSync('node_modules/'+a,'www/'+b,{recursive:true});
