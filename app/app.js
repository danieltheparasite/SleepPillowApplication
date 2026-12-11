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

const quests=['Put the phone away 30 minutes before bed','No caffeine after 2 pm','Dim the room lights','Do one breathing round'];
const lessons=[['🌙','How long is a typical sleep cycle?',['20 minutes','90 minutes','4 hours'],1],['⏰','What is sleep inertia?',['Grogginess after waking','Trouble falling asleep','Talking in sleep'],0],['☕','Why skip late caffeine?',['It cools you down','It stays active for hours','It causes snoring'],1],['📱','What helps before bed?',['Bright screens','Dim light','Hard exercise'],1],['📅','What keeps your body clock steady?',['Same wake time daily','Long weekend lie-ins','Late naps'],0]];
//UI
S.q||={};S.les||=[];S.nights||=[];S.fz??=1;S.goal||=2;
const win=(t,b)=>`<section class="win"><h2>${t}</h2><div class="body">${b}</div></section>`;
const btn=(t,fn,c='')=>`<button class="${c}" onclick="${fn}">${t}</button>`;
const opts=(k,l)=>`<div class="row">${l.map(([v,t])=>btn(t,`set('${k}',${v})`,S[k]==v?'sel':'')).join('')}</div>`;
const range=(k,t,a,b)=>`<label>${t}: <b>${S[k]}</b><input type="range" min="${a}" max="${b}" value="${S[k]}" onchange="set('${k}',+this.value)"></label>`;
function set(k,v){S[k]=v;save();sync();render()}
let tt;function toast(t){$('#toast').textContent=t;clearTimeout(tt);tt=setTimeout(()=>$('#toast').textContent='',2500)}
function reward(n){
  if(S.last!==day()){
    const saved=S.last===day(2)&&S.fz>0;if(saved)S.fz--;
    S.streak=S.last===day(1)||saved?S.streak+1:1;S.last=day();
    if(S.streak%7==0)S.fz=Math.min(2,S.fz+1);
  }
  if(S.night&&n!=10){S.nights=[...S.nights,{d:day(),h:Math.min(14,(Date.now()-S.night)/36e5)}].slice(-30);S.night=0}
  S.xp+=n;save();toast(`+${n} XP. ${S.streak}-day streak`);render()
}
function done(k){if(!S.done[k]){S.done[k]=1;S.xp+=10;save();toast('Step complete. +10 XP');render()}}
function go(t){tab=t;render()}
function bed(){if(!connected())return go('alarm');S.on=1;S.night=Date.now();sync();if(S.bed!==day()){S.bed=day();S.done.night=1;reward(10)}else{save();render()}}
function calibrate(){const p=Math.max(...live.l);if(p<10)return toast('No head detected. Rest on the pillow, then tap again.');done('fit');set('thr',Math.max(5,Math.min(80,Math.round(p*.6))))}
function quest(i){const q=S.q[day()]||=[];if(!q.includes(i)){q.push(i);S.xp+=5;if(q.length==S.goal)toast('Daily goal met');save();render()}}
let li=0;function answer(i){if(i!=lessons[li][3])return toast('Not quite. Try another answer.');if(!S.les.includes(li)){S.les.push(li);S.xp+=10;save()}toast('Correct');li=(li+1)%lessons.length;render()}
let ac,src,sound='',vol=.3,gain,off;
function quiet(){src&&src.stop();src=null;sound='';clearTimeout(off)}
function play(n){
  const was=sound;quiet();if(was===n)return render();
  ac||=new AudioContext();ac.resume();
  const b=ac.createBuffer(1,ac.sampleRate*8,ac.sampleRate),d=b.getChannelData(0);let l=0,p=0;
  for(let i=0;i<d.length;i++){const w=Math.random()*2-1;l=(l+.02*w)/1.02;p=.95*p+.05*w;
    d[i]=n=='White'?w*.4:n=='Pink'?p*3+w*.05:n=='Brown'?l*3:l*3*(.6+.4*Math.sin(i/ac.sampleRate*Math.PI/4))}
  src=ac.createBufferSource();src.buffer=b;src.loop=true;gain=ac.createGain();gain.gain.value=vol;src.connect(gain).connect(ac.destination);src.start();
  sound=n;off=setTimeout(()=>{quiet();render()},18e5);render()
}
let br,bt='In 4, hold 7, out 8';
function breathe(){clearInterval(br);let t=0;br=setInterval(()=>{const s=t++%19;bt=t>76?'Done. Sleep well.':s<4?'Breathe in '+(4-s):s<11?'Hold '+(11-s):'Breathe out '+(19-s);if(t>76)clearInterval(br);const e=$('#bt');if(e)e.textContent=bt},1000)}
const steps=[['pair','Connect your pillow',"go('alarm')"],['test','Test each motor',"go('alarm')"],['fit','Fit to your head',"go('alarm')"],['night','Start tonight',"bed()"]];
const views={
home(){
  if(live.st)return win(live.st==1?'Good morning':'Snoozing',btn('I’m up (+'+(snoozed?5:20)+' XP)',"send('X')",'go wide')+(live.st==1?btn('Snooze 5 minutes',"send('Z')",'wide'):''));
  const nx=steps.findIndex(s=>!S.done[s[0]]),q=S.q[day()]||[];
  return win('Tonight’s path',`<div class="path">${steps.map(([k,t,f],i)=>`<div>${btn(S.done[k]?'✓':i+1,f,'node '+(S.done[k]?'done':i==nx?'next':''))}<p>${t}</p></div>`).join('')}</div>`)+
  win(`Wind down ${Math.min(q.length,S.goal)}/${S.goal}`,`<progress max="${S.goal}" value="${q.length}"></progress>`+quests.map((t,i)=>btn((q.includes(i)?'✓ ':'')+t,`quest(${i})`,'wide '+(q.includes(i)?'sel':''))).join('')+'<p>Your daily goal</p>'+opts('goal',[[1,'Light'],[2,'Steady'],[4,'Full']]))
},
alarm(){
  const[h,m]=S.time.split(':'),at=c=>new Date(2000,0,2,h,m-c*90-15).toTimeString().slice(0,5);
  return win('Wake me at',`<input type="time" aria-label="Wake time" value="${S.time}" onchange="set('time',this.value)">`+opts('on',[[1,'Alarm on'],[0,'Off']])+`<p>Sleep at ${at(6)} or ${at(5)} for full cycles.</p>`)+
  win('Pillow',connected()?`<div class="row zones">${['Left','Centre','Right'].map(n=>`<div><i></i><span>${n}</span></div>`).join('')}</div><div class="row">${[0,1,2].map(i=>btn('Buzz '+(i+1),`send('M,${i}');done('test')`)).join('')}</div>`+btn('Fit to my head','calibrate()','wide')+(demo?btn('Demo: ring alarm',"dst=1;go('home')",'wide'):''):btn('Connect pillow','connect()','go wide')+btn('Try the demo','startDemo()','wide'))+
  win('Vibration',range('max','Strength %',30,100)+range('ramp','Seconds per step up',1,10)+'<p>Pattern</p>'+opts('pat',[[0,'Steady'],[1,'Pulse'],[2,'Wave']])+'<p>Where (Wave uses all)</p>'+opts('mode',[[-1,'Follow me'],[0,'L'],[1,'C'],[2,'R'],[3,'All']])+range('thr','Head detection %',5,80))
},
sounds:()=>win('Sound masking',`<div class="row">${['Pink','White','Brown','Ocean'].map(n=>btn(n,`play('${n}')`,sound==n?'sel':'')).join('')}</div><input type="range" aria-label="Volume" max="1" step=".05" value="${vol}" oninput="vol=+this.value;if(gain)gain.gain.value=vol"><p>Plays from your phone and stops after 30 minutes.</p>`)+win('4-7-8 breathing',`<p class="px" id="bt">${bt}</p>`+btn('Start','breathe()','wide')),
learn:()=>win(`Sleep lessons ${S.les.length}/${lessons.length}`,`<progress max="${lessons.length}" value="${S.les.length}"></progress><p>${lessons[li][0]} ${lessons[li][1]}</p>`+lessons[li][2].map((t,i)=>btn(t,`answer(${i})`,'wide')).join('')),
me:()=>win('Your streak',`<p class="px">${S.streak} days. ${S.fz} streak freeze${S.fz==1?'':'s'} ready.</p><p>A freeze covers one missed day. Earn one every 7 days.</p>`)+win('Recent nights',S.nights.length?`<div class="chart">${S.nights.slice(-7).map(n=>`<i style="height:${n.h*7}%" title="${n.h.toFixed(1)} h"></i>`).join('')}</div><p>Last: ${S.nights.at(-1).h.toFixed(1)} h in bed</p>`:'Tap “Start tonight” to log your first night.')+win('Badges',[['First night',S.nights.length],['7-day streak',S.streak>=7],['All lessons',S.les.length==lessons.length]].map(([t,ok])=>`<p>${ok?'🏅':'🔒'} ${t}</p>`).join(''))
};
function paint(){document.querySelectorAll('.zones div').forEach((d,i)=>{d.className=live.z==i?'on':'';d.firstChild.style.height=Math.min(100,live.l[i])+'%'})}
function render(){
  if(S.last&&S.last!==day()&&S.last!==day(1)&&!(S.last===day(2)&&S.fz))S.streak=0;
  if(S.done.night&&S.bed!==day())delete S.done.night;
  if(live.st==1&&src)quiet();
  $('#st').textContent=S.streak;$('#xp').textContent=S.xp;$('#link').textContent=cmd?'Connected':demo?'Demo':'Not connected';
  $('#m').innerHTML=views[tab]();
  $('#nav').innerHTML=[['home','Today'],['alarm','Alarm'],['sounds','Sounds'],['learn','Learn'],['me','Me']].map(([k,t])=>btn(t,`go('${k}')`,tab==k?'sel':'')).join('');
  paint();
}
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
render();
