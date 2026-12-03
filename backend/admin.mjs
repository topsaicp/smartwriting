import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {openStore} from './store.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const [command,address]=process.argv.slice(2);
if(command!=='promote'||!address){console.error('用法：npm run admin -- promote 实际注册邮箱');process.exitCode=1;}
else{const db=openStore(process.env.DB_PATH||path.join(root,'data','scholarflow.sqlite'));const u=db.prepare('SELECT * FROM users WHERE email=? AND (verified=1 OR ?=0) AND enabled=1').get(address.toLowerCase(),Number(process.env.EMAIL_VERIFICATION!=='optional'));if(!u){console.error('请先通过网站注册，并满足当前邮箱验证配置要求，再运行此命令。');process.exitCode=1;}else{db.prepare("UPDATE users SET role='admin' WHERE id=?").run(u.id);db.prepare('INSERT INTO audit(event,actor,target,created) VALUES(?,?,?,?)').run('cli_promote','server_operator',u.id,Date.now());console.log('已授予该账号管理员角色，请重新登录。');}db.close();}
