import {spawnSync} from 'node:child_process';
const win=process.platform==='win32';
const result=spawnSync(win?'gradlew.bat':'./gradlew',['assembleDebug'],{cwd:'android',stdio:'inherit',shell:win});
process.exit(result.status??1);
