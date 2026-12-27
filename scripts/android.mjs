import fs from 'fs';
const f='android/app/src/main/AndroidManifest.xml';
fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace('<activity','<activity android:screenOrientation="sensorLandscape"'));
