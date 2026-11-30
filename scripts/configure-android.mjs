import {existsSync} from 'node:fs';
import {readFile,writeFile} from 'node:fs/promises';
import {ANDROID_ADS,validAndroidConfig} from '../src/ads/android-config.js';
const root=new URL('../',import.meta.url);
const pkg=JSON.parse(await readFile(new URL('package.json',root),'utf8'));
const cap=JSON.parse(await readFile(new URL('capacitor.config.json',root),'utf8'));
const config=ANDROID_ADS;
if(config.mode!=='off'&&!validAndroidConfig(config))throw Error('Invalid Android ad settings. Check ANDROID-ADMOB.md.');
const appId=config.mode==='off'?'ca-app-pub-3940256099942544~3347511713':config.appId;
const manifest=new URL('android/app/src/main/AndroidManifest.xml',root);
let xml=await readFile(manifest,'utf8');
// Idempotent: remove existing AdMob meta-data and reinsert the configured app ID.
xml=xml.replace(/<meta-data\b(?=[^>]*android:name\s*=\s*["']com\.google\.android\.gms\.ads\.APPLICATION_ID["'])[^>]*(?:\/>|>\s*<\/meta-data>)/g,'');
if(!/<application\b[^>]*>/.test(xml))throw Error('Application manifest not found');
xml=xml.replace(/<application\b[^>]*>/,tag=>tag+'\n        <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="'+appId+'" />');
xml=xml.replace(/<activity\b[^>]*>/,tag=>tag.includes('android:screenOrientation=')?tag.replace(/android:screenOrientation="[^"]*"/,'android:screenOrientation="portrait"'):tag.replace(/(\s*\/?>)$/, ' android:screenOrientation="portrait"$1'));
if(!xml.includes('android.permission.INTERNET'))xml=xml.replace('</manifest>','    <uses-permission android:name="android.permission.INTERNET" />\n</manifest>');
await writeFile(manifest,xml);
const adaptiveIcon=`<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
`;
for(const name of ['ic_launcher.xml','ic_launcher_round.xml']){
  const iconUrl=new URL(`android/app/src/main/res/mipmap-anydpi-v26/${name}`,root);
  if(existsSync(iconUrl))await writeFile(iconUrl,adaptiveIcon);
}
const gradle=new URL('android/app/build.gradle',root);
let g=await readFile(gradle,'utf8');
const [major,minor,patch]=pkg.version.split('.').map(Number);const code=major*10000+minor*100+patch;
if(!/\bversionCode\s+\d+/.test(g)||!/\bversionName\s+["'][^"']+["']/.test(g))throw Error('Unexpected Gradle template: update version manually');
g=g.replace(/\bversionCode\s+\d+/,`versionCode ${code}`).replace(/\bversionName\s+["'][^"']+["']/,`versionName "${pkg.version}"`);
await writeFile(gradle,g);
console.log(`${cap.appName}: portrait, AdMob manifest (${config.mode}), version ${pkg.version} (${code}).`);
