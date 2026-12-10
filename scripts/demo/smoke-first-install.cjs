// First-install smoke run: exercises the real app stack (dist build) in a clean
// temp profile - fresh init, setup-wizard precondition, demo seed load, POS login,
// order -> KDS, receipt print to a virtual printer, automatic backup, restore read.
// Run: npm run build && (cd frontend && NEXT_BUILD_MODE=desktop npx next build) && node scripts/demo/smoke-first-install.cjs
// NOTE: the Windows installer step itself (SmartScreen, wizard UI) needs a real Windows machine.
const fs=require('fs'),os=require('os'),path=require('path'),net=require('net'),Module=require('module');
const demoDir=fs.mkdtempSync(path.join(os.tmpdir(),'gulf-smoke-'));
process.env.PORT='4101';process.env.KDS_PORT='4102';process.env.SERVER_APP_PORT='4103';
process.env.JWT_SECRET='smoke-secret';process.env.NODE_ENV='test';process.env.FLO_WHATSAPP_SOCKET_DISABLED='1';
process.env.FLO_AUTH_RATE_LIMIT_MAX='10000';process.env.FLO_SETTINGS_READ_RATE_LIMIT_MAX='100000';process.env.FLO_SETTINGS_WRITE_RATE_LIMIT_MAX='10000';
const ol=Module._load;
Module._load=function(r){ if(r==='electron') return {app:{isPackaged:true,getPath:()=>demoDir,getVersion:()=>'1.7.0'},safeStorage:{isEncryptionAvailable:()=>true,getSelectedStorageBackend:()=>'mock',encryptString:(v)=>Buffer.from(v.split('').reverse().join('')),decryptString:(v)=>v.toString().split('').reverse().join('')}}; return ol.apply(this,arguments); };
const results=[]; const check=(name,ok,detail)=>{results.push({name,ok,detail});console.log((ok?'PASS':'FAIL')+' | '+name+(detail?' | '+detail:''));};
(async()=>{
 // 1. Fresh install equivalent: init DB in clean profile
 const {initDatabase,getDatabase}=require(path.resolve(__dirname,'..','..','dist','main','db'));
 initDatabase();
 let db=getDatabase();
 check('fresh init: schema + integrity', db.prepare('PRAGMA integrity_check').get().integrity_check==='ok');
 // 2. Setup wizard precondition: no users yet on first run
 check('first run requires setup wizard (no users)', db.prepare('SELECT COUNT(*) c FROM users').get().c===0);
 // 3. Demo seed load
 const {seedGulfDemoRestaurant}=require('./seed-gulf-demo.cjs');
 seedGulfDemoRestaurant(db);
 const pc=db.prepare('SELECT COUNT(*) c FROM products').get().c;
 check('demo seed loads (20 products, KWD)', pc===20 && db.prepare("SELECT value FROM settings WHERE key='currency'").get().value==='KWD', 'products='+pc);
 // Virtual printer listener
 const chunks=[]; const vps=net.createServer(s=>{s.on('data',d=>chunks.push(d));});
 await new Promise(r=>vps.listen(9123,'127.0.0.1',r));
 // 4. Start servers, cashier login, create order
 const {startServer}=require(path.resolve(__dirname,'..','..','dist','main','server'));
 const {startKdsServer}=require(path.resolve(__dirname,'..','..','dist','main','kds-server'));
 await startServer(); await startKdsServer();
 const rq=async(port,m,p,body,tok)=>{const r=await fetch('http://127.0.0.1:'+port+p,{method:m,headers:{'content-type':'application/json',...(tok?{authorization:'Bearer '+tok}:{})},body:body?JSON.stringify(body):undefined});return {s:r.status,j:await r.json().catch(()=>({}))};};
 const login=await rq(4101,'POST','/api/auth/login',{email:'cashier@alsafina.demo',password:'E2ePass123!'});
 check('cashier login', login.s===200 && !!login.j.access_token, 'status='+login.s);
 const tok=login.j.access_token;
 const order=await rq(4101,'POST','/api/orders',{type:'dine_in',table_id:'tab-2',items:[{product_id:'prod-mixed-grill',quantity:1},{product_id:'prod-karak',quantity:2}]},tok);
 check('create dine-in order via POS API', order.s===201, 'status='+order.s+' total='+(order.j.order&&order.j.order.total));
 // 5. KDS sees the order
 const klogin=await rq(4102,'POST','/api/auth/login',{email:'chef@alsafina.demo',password:'E2ePass123!'});
 check('chef login on KDS', klogin.s===200 && !!klogin.j.access_token, 'status='+klogin.s);
 const kds=await rq(4102,'GET','/api/kds/orders',null,klogin.j.access_token);
 const found=(kds.j.orders||[]).some(o=>(o.items||[]).some(i=>String(i.product_name||'').includes('مشاوي')));
 check('order visible on KDS board', kds.s===200 && found, 'orders='+(kds.j.orders||[]).length);
 // 6. Receipt print pipeline: test print to virtual printer
 const mlogin=await rq(4101,'POST','/api/auth/login',{email:'manager@alsafina.demo',password:'E2ePass123!'});
 const pr=await rq(4101,'POST','/api/printers/printer-counter/test',null,mlogin.j.access_token);
 await new Promise(r=>setTimeout(r,800));
 const captured=Buffer.concat(chunks).toString('latin1');
 check('receipt print to virtual printer', pr.s===200 && chunks.length>0, 'status='+pr.s+' bytes='+Buffer.concat(chunks).length+' hasLabel='+captured.includes('GULF POS'));
 // 7. Backup
 const {localBackup,getLocalBackupDir}=require(path.resolve(__dirname,'..','..','dist','main','services','local-backup'));
 const bak=await localBackup.backupForSession(0,15000);
 const dir=getLocalBackupDir();
 const files=fs.readdirSync(dir).filter(f=>f.startsWith('gulf-backup-'));
 check('automatic local backup written', files.length>0, files[0]||'none');
 // 8. Restore validation: backup opens and holds seeded data
 const Database=require('better-sqlite3');
 const bdb=new Database(path.join(dir,files[0]),{readonly:true});
 const bp=bdb.prepare('SELECT COUNT(*) c FROM products').get().c;
 check('backup restores readable data (products)', bp===20, 'products='+bp);
 bdb.close();
 vps.close();
 const fails=results.filter(r=>!r.ok).length;
 console.log('=== '+results.length+' steps, '+(results.length-fails)+' passed, '+fails+' failed ===');
 process.exit(fails?1:0);
})().catch(e=>{console.error('SMOKE ERROR',e);process.exit(1);});
