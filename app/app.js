const SVC='7a1e0001-5b3c-4f2a-9c1d-0a2b3c4d5e6f',CMD='7a1e0002-5b3c-4f2a-9c1d-0a2b3c4d5e6f',STA='7a1e0003-5b3c-4f2a-9c1d-0a2b3c4d5e6f';
const KEY='puff';let S={time:'06:30',on:0,max:80,ramp:1,pat:0,mode:-1,thr:25,xp:0,streak:0,last:'',done:{},onb:0};
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const $=s=>document.querySelector(s),day=(o=0)=>new Date(Date.now()-o*864e5).toDateString();
let tab='home',step=0,cmd=null,demo=null,live={z:-1,l:[0,0,0],st:0},snoozed=false,dst=0;
const connected=()=>cmd||demo;

// ---------- link to pillow ----------
let queue=Promise.resolve();
function send(s){
  if(demo)return fake(s);
  if(cmd)queue=queue.then(()=>cmd.writeValue(new TextEncoder().encode(s))).catch(()=>toast('Send failed, try again'));
}
const secs=()=>{const d=new Date();return d.getHours()*3600+d.getMinutes()*60+d.getSeconds()};
function sync(){const[h,m]=S.time.split(':');send('N,'+secs());send(`C,${S.max},${S.ramp},${S.pat},${S.mode},${S.thr}`);send(`A,${h*60+ +m},${S.on}`)}
async function connect(){
  if(!navigator.bluetooth)return toast('Open in Chrome on Android (iPhone: Bluefy browser)');
  try{
    const dev=await navigator.bluetooth.requestDevice({filters:[{services:[SVC]}]});
    const svc=await(await dev.gatt.connect()).getPrimaryService(SVC);
    const sta=await svc.getCharacteristic(STA);
    sta.addEventListener('characteristicvaluechanged',e=>onStatus(new TextDecoder().decode(e.target.value)));
    await sta.startNotifications();
    cmd=await svc.getCharacteristic(CMD);
    dev.addEventListener('gattserverdisconnected',()=>{cmd=null;live.st=0;render()});
    clearInterval(demo);demo=null;sync();done('pair');render();
  }catch(e){toast('Could not connect. Is the pillow powered?')}
}
function startDemo(){let t=0;demo=setInterval(()=>{const z=Math.floor(t++/30)%3;onStatus(`S,${z},${[0,1,2].map(i=>i==z?62:9).join(',')},${dst}`)},200);done('pair');render()}
function fake(s){if(s==='X')dst=0;if(s==='Z')dst=2;if(s[0]==='M')toast('Demo: motor '+(+s[2]+1)+' buzzes')}
function onStatus(msg){
  const a=msg.split(',').slice(1).map(Number),was=live.st;
  live={z:a[0],l:a.slice(1,4),st:a[4]};
  if(live.st==2)snoozed=true;
  if(was&&!live.st){reward(snoozed?5:20);snoozed=false}
  if(was!=live.st)render();else paint();
}

// ---------- habit loop ----------
function reward(n){
  if(S.last!==day()){S.streak=S.last===day(1)?S.streak+1:1;S.last=day()}
  S.xp+=n;save();toast(`+${n} XP · ${S.streak} day streak 🔥`);render()
}
function done(k){if(!S.done[k]){S.done[k]=1;S.xp+=10;save();toast('Lesson complete! +10 XP');render()}}
function toast(t){const d=document.createElement('div');d.className='card';d.style.cssText='position:fixed;left:18px;right:18px;top:50px;background:var(--y);color:#27243a;text-align:center;z-index:9';d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),2500)}

// ---------- screens ----------
const opts=(k,list)=>list.map(([v,t])=>`<button class="${S[k]==v?'sel':''}" onclick="set('${k}',${v})">${t}</button>`).join('');
const range=(k,t,min,max,u)=>`<div class="card">${t}: <b id="v_${k}">${S[k]}</b>${u}<input type="range" aria-label="${t}" min="${min}" max="${max}" value="${S[k]}" oninput="v_${k}.textContent=this.value" onchange="set('${k}',+this.value)"></div>`;
function set(k,v){S[k]=v;save();sync();render()}
const Q=[
 ['When should I wake you?',()=>`<input type="time" aria-label="Wake time" value="${S.time}" onchange="S.time=this.value;S.on=1;save();sync()">`],
 ['How strong should the buzz be?',()=>opts('max',[[50,'🪶 Gentle'],[75,'🙂 Medium'],[100,'💪 Strong']])],
 ['How fast should it build up?',()=>opts('ramp',[[3,'🐢 Slowly'],[1,'🚶 Normal'],[.5,'⚡ Quickly']].map(a=>[a[0]<1?1:a[0]==1?2:4,a[1]]))],
 ['Which feeling do you like?',()=>opts('pat',[[0,'➖ Steady'],[1,'💓 Pulse'],[2,'🌊 Wave']])]
];
function onboard(){const[q,body]=Q[step];return`<div class="card" style="padding:4px;border:0"><progress style="width:100%" max="4" value="${step+1}"></progress></div><div class="puff"></div><h1>${q}</h1>${body()}<button class="go" onclick="next()">CONTINUE</button>`}
function next(){if(step==0){S.on=1}if(++step>=Q.length){S.onb=1;done('setup');sync()}save();render()}
const step_=(k,n,t,d,fn)=>`<button class="step ${S.done[k]?'done':''}" onclick="${fn}"><b>${S.done[k]?'✓':n}</b><span>${t}<small>${d}</small></span></button>`;
const icon=d=>`<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${d}"/></svg>`;
function drag(el){let x=0,y=0,px,py;el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);px=e.clientX-x;py=e.clientY-y};el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){x=e.clientX-px;y=e.clientY-py;el.style.translate=x+'px '+y+'px'}}}
const views={
 home:()=>live.st?`<div class="puff ring"></div><h1>${live.st==1?'Good morning!':'Five more minutes…'}</h1><p>Get up without snoozing for +20 XP</p><button class="go" onclick="send('X')">I’m up</button>${live.st==1?`<button onclick="send('Z')">Snooze (+5 XP only)</button>`:''}`
  :`<h1>Hey, I’m Puff and I wake you up gently :)</h1><div class="puff"></div><div class="bits" aria-hidden="true"><span>⏰</span><span>🌙</span><span>✏️</span><span>🧦</span></div>
  <div class="card"><h2>About your night</h2>Wake time: ${S.on?S.time:'alarm off'}<br>Strength: ${S.max}%<br>Feeling: ${['steady','pulse','wave'][S.pat]}<br>Streak: ${S.streak} days</div>
  <div class="card book"><h2>Process</h2>${step_('pair',1,'Getting to know you','Connect your pillow',"go('pillow')")}${step_('test',2,'Feel the buzz','Try each motor',"go('pillow')")}${step_('fit',3,'Fit to your head','Rest and calibrate',"go('pillow')")}${step_('night',4,'Good night','Tonight’s check-in','bed()')}</div>`,
 pillow:()=>connected()?`<h1>Your pillow</h1><div class="row zones">${['Left','Centre','Right'].map((n,i)=>`<div><i></i><span>${n}</span></div>`).join('')}</div><p id="where"></p><div class="row">${[0,1,2].map(i=>`<button onclick="send('M,${i}');done('test')">Buzz ${i+1}</button>`).join('')}</div><button class="pri" onclick="calibrate()">Rest your head, then tap to fit</button>${demo?'<button onclick="dst=1;go(\'home\')">Demo: ring alarm</button>':''}`
  :`<div class="puff"></div><h1>Let’s find your pillow</h1><p>Power it on and keep your phone close.</p><button class="go" onclick="connect()">CONNECT</button><button onclick="startDemo()">Try demo (no hardware)</button>`,
 tune:()=>`<h1>Make it yours</h1><div class="card"><input type="time" aria-label="Wake time" value="${S.time}" onchange="set('time',this.value)"><div class="row">${opts('on',[[1,'Alarm on'],[0,'Off']])}</div></div>${range('max','Strength',30,100,'%')}${range('ramp','Seconds per step up',1,10,' s')}<div class="card">Pattern<div class="row">${opts('pat',[[0,'Steady'],[1,'Pulse'],[2,'Wave']])}</div></div><div class="card">Where to buzz (Wave uses all)<div class="row">${opts('mode',[[-1,'Follow me'],[0,'L'],[1,'C'],[2,'R'],[3,'All']])}</div></div>${range('thr','Head detection level',5,80,'%')}`
};
function calibrate(){const p=Math.max(...live.l);if(p<10)return toast('I can’t feel your head yet');done('fit');set('thr',Math.max(5,Math.min(80,Math.round(p*.6))))}
function bed(){if(!connected())return go('pillow');sync();set('on',1);if(S.bed!==day()){S.bed=day();S.done.night=1;reward(10)}}
function go(t){tab=t;render()}
function paint(){
  document.querySelectorAll('.zones div').forEach((d,i)=>{d.className=live.z==i?'on':'';d.firstChild.style.height=Math.min(100,live.l[i])+'%'});
  const w=$('#where');if(w)w.textContent=live.z<0?'No head detected':'Head is on the '+['left','centre','right'][live.z];
}
function render(){
  if(S.last&&S.last!==day()&&S.last!==day(1))S.streak=0;
  if(S.done.night&&S.bed!==day())delete S.done.night;
  $('#st').textContent=S.streak;$('#xp').textContent=S.xp;$('#link').textContent=cmd?'🟢 Connected':demo?'🟡 Demo':'⚪ Not connected';
  $('#m').innerHTML=S.onb?views[tab]():onboard();
  $('#nav').style.display=S.onb?'flex':'none';
  $('#nav').innerHTML=[['home','Today','M5 15L16 5l11 10M8 13v14h16V13M14 27v-7h5v7'],['pillow','Pillow','M4 8q12 5 24 0q-4 8 0 17q-12-4-24 0q4-8 0-17z'],['tune','Tune','M5 9h13M24 9h3M5 23h3M14 23h13M21 6v6M11 20v6']].map(([k,t,d])=>`<button class="${tab==k?'sel':''}" onclick="go('${k}')">${icon(d)}${t}</button>`).join('');
  document.querySelectorAll('.bits span').forEach(drag);
  paint();
}
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
render();
