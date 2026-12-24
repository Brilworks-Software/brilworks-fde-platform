// The learning platform's screens. main.ts signs the person in and then calls run().
import M from './modules.json';
import LS from './lessons.json';
import VD from './videos.json';
import LINKS from './video-links.json';
import { admin } from './admin.js';
import { hasChapters, loadChapters, chapters, chapterHtml, wireQuiz } from './chapter.js';
import TV from './topic-videos.json';

export function run(services, questions, signOut) {
const N=M.length;
const rich=t=>esc(t).replace(/`([^`]+)`/g,'<code>$1</code>');
const G=[['Web app',1,4,'Foundations, screens, backend and a live release.'],['AI and ML',5,8,'From simple models to a safe support agent.'],['Mobile app',9,10,'The same product on a phone.'],['Security',11,11,'Find and fix problems in your own app.'],['Final project',12,13,'A full customer cycle, from discovery to handover.']];
const L={none:'Not started',progress:'In progress',submitted:'Waiting for review',changes:'Changes needed',approved:'Approved'};
const $=s=>document.querySelector(s),app=$('#app'),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const obj=x=>x&&typeof x=='object'&&!Array.isArray(x),merge=(a,b)=>{const o={...(a||{})};for(const k in b||{})o[k]=obj(b[k])?merge(obj(o[k])?o[k]:{},b[k]):b[k];return o};
const has=o=>Object.keys(o).length>0,safe=u=>/^https:\/\/[^\s]+$/i.test(u||'');
let db,user,uid=null,mentor=false,loaded=false,exists=false,ro=true,server={},inflight={},pending={},busy=false,timer,
 mine={},works={},revs={},gotW=false,gotR=false,draft={},sel=null,selM=null,names={},dirty=false,armed=false,msg='',local=false,focused=false,bypass=false,paused=false,why='',since=0,rename=false,picks={},unlocked=false,ask=false,codes={},cdraft={},rcode={},bid=null,cm=null,copied='',job=null,jt,ct,editor=false,offline=false;
const me=()=>merge(merge(server,inflight),pending);
const mod=(d,n)=>(d?.m||{})[n]||{};
const GR=[['t','topics'],['e','exercises'],['b','steps'],['c','checks'],['q','questions']];
const count=(d,n)=>{let a=0,t=0;const w=mod(d,n);for(const [k,f] of GR)M[n-1][f].forEach((_,i)=>{t++;const v=(w[k]||{})[i];if(k=='q'?String(v||'').trim():v)a++});return{a,t,p:Math.round(a/t*100)}};
const status=(d,r,n)=>{const w=mod(d,n),v=mod(r,n),s=w.sub?.no||0;if(s&&v.no===s)return v.ok?'approved':'changes';if(s)return'submitted';return count(d,n).a||w.link||w.demo||w.notes?'progress':'none'};
const save=t=>$('#save').textContent=t;
const note=t=>{$('#note').hidden=!t;$('#notet').textContent=t||''};

const KEY='brilworks-fde';
const lsGet=(k,d)=>{try{return JSON.parse(localStorage.getItem(KEY+k)||'null')??d}catch{return d}},lsSet=(k,v)=>{try{v==null?localStorage.removeItem(KEY+k):localStorage.setItem(KEY+k,JSON.stringify(v));return true}catch{return false}};
// online work also stays on the device: a full copy, and the changes that have not been sent yet
const copy=()=>{if(uid&&loaded&&!local)lsSet('-copy',{uid,data:me(),unsent:merge(inflight,pending)})},SAVED='Saved on this device and online';
const own=()=>local||!uid?'device':uid;
function ownWork(){if(editor&&!local)return;const d=me();works=d.name||has(d.m||{})?{...(editor?works:{}),[own()]:d}:editor?works:{};revs={...(editor?revs:{}),...(has(mine)?{[own()]:mine}:{})};gotW=gotR=true}
const keepLocal=()=>{try{localStorage.setItem(KEY,JSON.stringify(server));save('Saved on this device')}catch{save('Not saved');note('This browser does not allow saving. Copy your report before you close the page.')}};
function goLocal(){if(local)return;local=true;loaded=true;ro=false;const cp=lsGet('-copy',null),old=lsGet('',null)||(cp&&(!uid||cp.uid===uid)?cp.data:{});mine=lsGet('-review',{});server=merge(merge(old,server),merge(inflight,pending));inflight={};pending={};keepLocal();note('Your work is saved on this device, in this browser. You can send your mentor the report from each module.');render()}
const put=(n,p)=>raw({m:{[n]:p}}),bump=(n,k)=>put(n,{f:{[k]:(mod(me(),n).f?.[k]||0)+1}});
function raw(patch){if(ro)return;if(local){server=merge(server,patch);keepLocal();return sync()}pending=merge(pending,patch);save('Saving…');clearTimeout(timer);timer=setTimeout(flush,500);copy();sync()}
async function flush(){clearTimeout(timer);if(local||busy||!loaded||!has(pending))return;busy=true;inflight=pending;pending={};
 try{const r=db.doc('work/'+uid);await(exists?r.update(inflight):r.set(merge(server,inflight)));exists=true;server=merge(server,inflight);inflight={};copy();if(!has(pending))save(SAVED)}
 catch(e){pending=merge(inflight,pending);inflight={};busy=false;{save('Saved on this device');note('Your last change is saved on this device, but not online yet. It will be sent when the connection returns.');timer=setTimeout(flush,8000)}return}
 busy=false;note('');if(has(pending))timer=setTimeout(flush,300)}

const view=()=>{const h=location.hash.slice(1),m=/^module-(\d+)(?:\/[a-z]+(?:-\d+)?)?$/.exec(h);return m&&M[m[1]-1]?+m[1]:editor&&(h=='review'||h=='overview')?h:'home'};
// the mentor's own screens need no full screen
const desk=()=>['review','overview'].includes(view());

// each module is a list of small steps, and the page shows one of them at a time
const stepsOf=n=>{const m=M[n-1];return[{id:'start',g:'Watch',t:'Watch the lesson'},...m.topics.map((x,i)=>({id:'learn-'+(i+1),g:'Learn',t:x[0],k:'t',i})),{id:'example',g:'Example',t:/template/.test(m.sample[0])?'Use the template':'Study the example'},...m.exercises.map((x,i)=>({id:'practise-'+(i+1),g:'Practise',t:x,k:'e',i})),{id:'build',g:'Build',t:m.build},{id:'explain',g:'Explain',t:'Explain in your own words'},{id:'finish',g:'Submit',t:'Check and submit'}]};
const isDone=(n,x)=>{const w=mod(me(),n),m=M[n-1];return x.k?!!(w[x.k]||{})[x.i]:x.id=='build'?m.steps.every((_,i)=>(w.b||{})[i]):x.id=='explain'?m.questions.every((_,i)=>String((w.q||{})[i]||'').trim()):x.id=='finish'?!!w.sub?.no:!!(w.seen||{})[x.id]};
const at=()=>{const a=lsGet('-at',{});return a.uid===own()?a:{uid:own(),m:{}}};
const resume=n=>{const l=stepsOf(n),s=status(me(),mine,n);if(s=='changes')return'finish';const id=at().m[n];return l.some(x=>x.id==id)?id:(l.find(x=>x.k&&!isDone(n,x)&&count(me(),n).a)||l[0]).id};
const stepId=()=>location.hash.split('/')[1]||'';
const st=(s,id='')=>`<span class="st ${s}" ${id}>${L[s]}</span>`;

function home(){const d=me(),s=M.map((_,i)=>status(d,mine,i+1)),sent=s.filter(x=>x=='submitted').length,ok=s.filter(x=>x=='approved').length;let nx=s.findIndex(x=>x=='changes');if(nx<0)nx=s.findIndex(x=>x=='progress');if(nx<0)nx=s.findIndex(x=>x=='none');
 app.innerHTML=`<div class="hero"><div class="w"><h1>${d.name?`Welcome, ${esc(d.name)}`:'Forward Deployed Engineer training'}</h1><p>This is your Forward Deployed Engineer training. Build one HelpDesk app from first commit to customer handover. Each module adds a real part of it, and your mentor reviews every one.</p>
 <div class="path">${G.map(([g,a,b])=>`<div><i>${M.slice(a-1,b).map((m,i)=>`<a class="${s[a-1+i]}" href="#module-${a+i}" aria-label="Module ${a+i}, ${esc(m.title)}, ${L[s[a-1+i]]}">${a+i}</a>`).join('')}</i><span>${g}</span></div>`).join('')}</div>
 <div class="go">${nx<0?'':`<a class="btn pri" href="#module-${nx+1}">${s[nx]=='none'?'Start':'Continue'} module ${nx+1}: ${esc(M[nx].title)}</a>`}<span>${local?sent+' of '+N+' modules submitted':ok+' of '+N+' modules approved'}</span></div></div></div>`+
 G.map(([g,a,b,t])=>`<div class="grp"><div class="w"><div><h2>${g}</h2><p class="mut">${t}</p></div><div>${M.slice(a-1,b).map((m,i)=>{const n=a+i;return`<a class="row ${isOpen(n)?'':'lock'}" href="#module-${n}"><h3>${n}. ${esc(m.title)}</h3>${isOpen(n)?st(s[n-1]):'<span class="st">Locked</span>'}<span class="mut" style="grid-column:1/-1">${esc(m.goal)}</span><span class="bar" role="img" aria-label="${count(d,n).a} of ${count(d,n).t} items done"><b style="width:${count(d,n).p}%"></b></span></a>`}).join('')}</div></div></div>`).join('')}

const cks=(n,k,arr,f)=>arr.map((x,i)=>`<label class="ck"><input type="checkbox" id="${k}-${i}" data-g="${k}" data-i="${i}" ${ro?'disabled':''}><span class="x">${f?f(x):esc(x)}</span></label>`).join('');
const isOpen=n=>unlocked||n==1||!!mod(me(),n-1).sub?.no||!!mod(me(),n).sub?.no;
function report(n){const d=me(),w=mod(d,n),m=M[n-1],o=[`Brilworks FDE training: ${n}. ${m.title}`,`Name: ${d.name||''}`,`Repository: ${w.link||'-'}`,`Demo: ${w.demo||'-'}`,`Notes: ${w.notes||'-'}`,`Left full screen: ${w.f?.left||0}. Paste attempts in answers: ${w.f?.paste||0}. Large pastes in code: ${w.f?.code||0}.`,''];m.questions.forEach((q,i)=>o.push(q,(w.q||{})[i]||'No answer',''));m.exercises.forEach((q,i)=>o.push(`Exercise ${i+1} (${(w.e||{})[i]?'done':'not done'}): ${q}`,(w.x||{})[i]||'No result written',...(codes[`m${n}-e${i}`]?.code?['Code:',codes[`m${n}-e${i}`].code]:[]),''));return o.join('\n')}
const pre=t=>`<div class="code"><button data-copy>Copy</button><pre>${esc(t)}</pre></div>`;
const film=(label,src,parts)=>`<section id="watch"><video id="vid" controls controlslist="nofullscreen nodownload" disablepictureinpicture playsinline preload="metadata" aria-label="Lesson video: ${esc(label)}" src="${esc(src)}"></video><div class="chs" role="group" aria-label="Jump to a part of the video">${parts.map(([a,b])=>`<button data-at="${b}">${esc(a)}</button>`).join('')}</div><p class="mut" id="verr" hidden>The video did not load. Check your connection and open the module again.</p></section>`;
const tick=(x,label)=>`<label class="ck big"><input type="checkbox" id="done" data-g="${x.k}" data-i="${x.i}" ${ro?'disabled':''}><span>${label}</span></label>`;
function body(n,x){const m=M[n-1],l=LS[n-1],dis=ro?'disabled':'',i=x.i;
 if(x.id=='start')return`<h1 tabindex="-1">${esc(m.title)}</h1><p class="lead">${esc(m.goal)}</p>${m.note?`<p class="warn"><b>Important:</b> ${esc(m.note)}</p>`:''}
 ${VD[n]?film(m.title,LINKS[n]||`/videos/${String(n).padStart(2,'0')}.mp4`,VD[n]):''}
 ${l?`<section class="short"><h2>In short</h2><ul>${l.s.map(t=>`<li>${rich(t)}</li>`).join('')}</ul></section>`:''}`;
 if(x.k=='t'){const t=l?.t[i],text=chapters(n)?.[i],ch=text?chapterHtml(text):null;return`<p class="where">Topic ${i+1} of ${m.topics.length}</p><h1 tabindex="-1">${esc(x.t)}</h1><p class="lead">${esc(m.topics[i][1])}</p>${TV[n+'-'+(i+1)]?film(x.t,TV[n+'-'+(i+1)].url,TV[n+'-'+(i+1)].parts):''}${t?`${ch?`<div class="toc" role="navigation" aria-label="On this page"><h2>On this page</h2><ol>${ch.parts.map((p,j)=>`<li><button type="button" data-part="${j}">${esc(p)}</button></li>`).join('')}</ol></div><div class="read chap">${ch.html}</div>`:`<div class="read">${t.d.map(p=>`<p>${rich(p)}</p>`).join('')}</div>${t.c?pre(t.c):''}`}
 <div class="call bad"><h2>Common mistake</h2><p>${rich(t.k)}</p></div><div class="call try"><h2>Try it</h2><p>${rich(t.y)}</p><button data-code="s">Open scratch pad</button></div>`:'<p>The lesson text did not load. Reload the page to see it.</p>'}${tick(x,'I can explain this to someone else')}`}
 if(x.id=='example')return`<h1 tabindex="-1">${esc(x.t)}</h1><p class="lead">${esc(m.sample[0])}</p>${pre(m.sample[1])}<section><h2>Read more</h2><ul class="refs">${m.refs.map(r=>`<li><a href="${esc(r[1])}">${esc(r[0])}</a></li>`).join('')}</ul></section>`;
 if(x.k=='e')return`<p class="where">Exercise ${i+1} of ${m.exercises.length}</p><h1 tabindex="-1" class="task">${esc(x.t)}</h1>${l?`<div class="read"><h2>How to do it</h2><p>${rich(l.e[i][0])}</p></div><div class="call try"><h2>You are done when</h2><p>${rich(l.e[i][1])}</p></div>`:''}
 ${l?.x?.[i]?`<p class="acts"><button class="pri" data-code="e${i}">Open the code editor</button></p>`:'<p class="mut">This one needs real tools or your own project. Press “Use outside tools” at the top before you switch.</p>'}
 <div class="field"><label class="f" for="x-${i}">Your result</label><textarea id="x-${i}" data-g="x" data-i="${i}" maxlength="1500" placeholder="What you did, what happened, or a link" ${dis}></textarea></div>${tick(x,'I finished this exercise')}`;
 if(x.id=='build')return`<p class="where">Build</p><h1 tabindex="-1" class="task">${esc(m.build)}</h1><p class="lead">Do this in your own project. Press “Use outside tools” at the top before you switch, then tick each part here.</p><section>${cks(n,'b',m.steps)}</section>`;
 if(x.id=='explain')return`<h1 tabindex="-1">${esc(x.t)}</h1><p class="lead">Type these yourself, without AI. Pasting is switched off here, and your mentor will ask you about them.</p>${m.questions.map((q,j)=>`<div class="q"><label class="f" for="q-${j}">${esc(q)}</label><textarea id="q-${j}" data-g="q" data-i="${j}" maxlength="4000" ${dis}></textarea></div>`).join('')}`;
 return`<h1 tabindex="-1">${esc(x.t)}</h1><p class="lead">Check your work, add your links, then send it to your mentor.</p><section><h2>Finished when</h2>${cks(n,'c',m.checks)}</section>
 <section class="fields"><h2>Your work</h2><div><label class="f" for="link">Repository link</label><input id="link" data-k="link" type="url" placeholder="https://" maxlength="500" ${dis}></div>
 <div><label class="f" for="demo">Live app or demo link (optional)</label><input id="demo" data-k="demo" type="url" placeholder="https://" maxlength="500" ${dis}></div>
 <div><label class="f" for="notes">Notes for your mentor (optional)</label><textarea id="notes" data-k="notes" maxlength="4000" ${dis}></textarea></div></section>
 <div class="send"><div id="need" role="status"></div><div class="acts"><button class="pri" id="submit"></button><button id="rep" ${local?'':'hidden'}>Copy report for mentor</button></div><p class="mut" id="fc"></p></div>`}
const wideRail=matchMedia('(min-width:901px)');wideRail.addEventListener('change',()=>{const r=$('#rail');if(r)r.open=wideRail.matches});
function rail(n,cur){const l=stepsOf(n),c=count(me(),n),gs=[...new Set(l.map(x=>x.g))],mark=d=>`<i class="dot ${d?'on':''}"></i>${d?'<span class="vh">Done: </span>':''}`;
 return`<h2>${n}. ${esc(M[n-1].title)}</h2><div><span class="bar"><b style="width:${c.p}%"></b></span><p class="mut">${c.a} of ${c.t} items done</p>${st(status(me(),mine,n))}</div><ol>${gs.map(g=>{const xs=l.filter(x=>x.g==g),done=xs.filter(x=>isDone(n,x)).length,one=xs.length==1,here=xs.some(x=>x.id==cur),to=(xs.find(x=>!isDone(n,x))||xs[0]).id;
 return`<li><a href="#module-${n}/${to}" ${here&&one?'aria-current="step"':''} class="${here?'here':''}">${mark(done==xs.length)}<span>${g}</span>${one?'':`<small>${done} of ${xs.length}</small>`}</a>${here&&!one?`<ol>${xs.map(x=>`<li><a href="#module-${n}/${x.id}" ${x.id==cur?'aria-current="step"':''}>${mark(isDone(n,x))}<span>${esc(x.t)}</span></a></li>`).join('')}</ol>`:''}</li>`}).join('')}</ol>`}
function module(n){const m=M[n-1];
 if(!isOpen(n)){app.innerHTML=`<div class="hero"><div class="w"><h1>${n}. ${esc(m.title)}</h1><p>This module opens after you submit module ${n-1}, ${esc(M[n-2].title)}.</p><div class="go"><a class="btn pri" href="#module-${n-1}">Go to module ${n-1}</a></div></div></div>`;return}
 const l=stepsOf(n),p=Math.max(0,l.findIndex(x=>x.id==stepId())),x=l[p],back=l[p-1],next=l[p+1],short=y=>y.k=='e'?'Exercise '+(y.i+1):y.id=='build'?'Build':y.t;
 if(loaded){const a=at();a.m[n]=x.id;lsSet('-at',a)}
 app.innerHTML=`<div class="w mod"><details id="rail" ${wideRail.matches?'open':''}><summary>Module ${n} outline <span class="mut">${esc(x.g)}${x.k?` ${x.i+1} of ${l.filter(y=>y.g==x.g).length}`:''}</span></summary><nav aria-label="Module outline" id="railin"></nav></details>
 <article><div id="fb"></div>${body(n,x)}<div class="pn">${back?`<a class="btn" href="#module-${n}/${back.id}">Back</a>`:'<a class="btn" href="#home">All modules</a>'}${next?`<a class="btn pri" id="next" href="#module-${n}/${next.id}">Next: ${esc(short(next))}</a>`:n<N?`<a class="btn" id="nextm" href="#module-${n+1}">Next module</a>`:''}</div></article></div>`;
 if(x.k=='t'&&hasChapters(n)&&!chapters(n))loadChapters(n).then(()=>{if(shown===location.hash&&location.hash===`#module-${n}/${x.id}`)module(n)},()=>{});
 wireQuiz(app);app.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>{const h=$('#part-'+b.dataset.part);h.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});h.focus({preventScroll:true})});
 app.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{copied=b.nextElementSibling.textContent.trim();try{await navigator.clipboard.writeText(b.nextElementSibling.textContent);b.textContent='Copied'}catch{b.textContent='Select the text to copy'}setTimeout(()=>b.textContent='Copy',2500)});
 if(x.id=='example'&&!isDone(n,x)&&!ro)$('#next').onclick=()=>put(n,{seen:{example:true}});
 if($('#vid')){const v=$('#vid'),k=own()+'/'+n+(x.k?'-'+(x.i+1):'');let last=0;v.onerror=()=>$('#verr').hidden=false;
  v.addEventListener('loadedmetadata',()=>{const t=lsGet('-video',{})[k]||0;if(t>5&&t<v.duration-10&&v.currentTime<1)v.currentTime=t},{once:true});
  app.querySelectorAll('[data-at]').forEach(b=>b.onclick=async()=>{const at=+b.dataset.at,can=()=>v.seekable.length&&v.seekable.end(0)>=at;if(!can()&&!v.src.startsWith('blob:')){b.disabled=true;try{const r=await fetch(v.src);if(r.ok){v.src=URL.createObjectURL(await r.blob());await new Promise(z=>{v.onloadedmetadata=z;setTimeout(z,8000)})}}catch{}b.disabled=false}v.currentTime=at;v.play().catch(()=>{})});
  v.ontimeupdate=()=>{const l=[...app.querySelectorAll('[data-at]')];let c=null;l.forEach(b=>{if(+b.dataset.at<=v.currentTime+.2)c=b});l.forEach(b=>b.toggleAttribute('aria-current',b===c));if(Math.abs(v.currentTime-last)>4){last=v.currentTime;lsSet('-video',{...lsGet('-video',{}),[k]:Math.round(last)})}if(v.duration&&v.currentTime>v.duration*.95&&x.id=='start'&&!isDone(n,x)&&!ro)put(n,{seen:{start:true}})}}
 app.querySelectorAll('[data-code]').forEach(b=>b.onclick=()=>openBench(n,b.dataset.code));
 if($('#submit')){$('#rep').onclick=async e=>{try{await navigator.clipboard.writeText(report(n));e.target.textContent='Report copied'}catch{e.target.textContent='Copy was blocked. Try again.'}};
 $('#submit').onclick=()=>{if(need(n).length)return;keepTime();put(n,{sub:{no:(mod(me(),n).sub?.no||0)+1,at:new Date().toISOString()}});flush()}}
 sync()}
const need=n=>{const w=mod(me(),n),m=M[n-1],o=[];if(!safe(w.link))o.push(['Add a repository link that starts with https://','']);const q=m.questions.filter((_,i)=>!String((w.q||{})[i]||'').trim()).length,c=m.checks.filter((_,i)=>!(w.c||{})[i]).length;if(q)o.push([`Answer ${q} more question${q>1?'s':''}`,'explain']);if(c)o.push([`Tick ${c} more item${c>1?'s':''} under Finished when`,'']);return o};
const html=(e,t)=>{if(e&&e.dataset.h!==t){e.dataset.h=t;e.innerHTML=t}};
function sync(){$('#who0').textContent=me().name||'';const n=view();if(typeof n!='number'||!$('#railin'))return;const d=me(),w=mod(d,n),s=status(d,mine,n),v=mod(mine,n),cur=stepId()||'start';
 app.querySelectorAll('[data-g]').forEach(e=>{const x=(w[e.dataset.g]||{})[e.dataset.i];if(e.type=='checkbox')e.checked=!!x;else if(e!==document.activeElement)e.value=x||''});
 app.querySelectorAll('[data-k]').forEach(e=>{if(e!==document.activeElement)e.value=w[e.dataset.k]||''});
 html($('#railin'),rail(n,cur));
 html($('#fb'),v.no&&(cur=='start'||cur=='finish')?`<div class="fb ${v.ok?'':'changes'}"><h2>${v.ok?'Approved by your mentor':v.no===w.sub?.no?'Your mentor asked for changes':'Feedback on your earlier submission'} (score ${esc(v.score)} of 5)</h2><p>${esc(v.text||'')}</p></div>`:'');
 if(!$('#submit'))return;
 const o=need(n),b=$('#submit');b.textContent=s=='changes'?'Submit again':s=='submitted'?'Submitted':s=='approved'?'Approved':'Submit for review';b.disabled=ro||o.length>0||s=='submitted'||s=='approved';if($('#nextm')){$('#nextm').hidden=!isOpen(n+1);$('#nextm').classList.toggle('pri',isOpen(n+1))}
 html($('#need'),ro||s=='approved'?'':s=='submitted'?`<p>${local?'Your mentor can open Mentor review on this device, or you can send the report. The next module is open.':'Your mentor can see this work. The next module is open.'}</p>`:o.length?`<h2>Before you submit</h2><ul>${o.map(([t,to])=>`<li>${to?`<a href="#module-${n}/${to}">${t}</a>`:t}</li>`).join('')}</ul>`:'<p><b>Ready to submit.</b></p>');
 $('#fc').textContent=`Left full screen: ${w.f?.left||0}. Paste attempts in answers: ${w.f?.paste||0}. Large pastes in code: ${w.f?.code||0}. Your mentor sees these and your active time.`}

function review(){ownWork();const ids=Object.keys(works);if(!ids.length){app.innerHTML=`<div class="w" style="padding-block:48px"><h1>Review work</h1><p style="margin-top:14px;max-width:60ch">${!editor?'No work is saved on this device yet.':gotW?'Nobody has started yet. Send your intern the link to this site. Their name appears here after they start.':'Loading work…'}</p></div>`;return}
 if(!works[sel]){sel=ids.find(i=>M.some((_,k)=>status(works[i],revs[i],k+1)=='submitted'))||ids[0];selM=null}
 if(!rcode[sel]&&sel==='device')rcode[sel]={...lsGet('-codecopy',{}),...lsGet('-code',{})};
 if(!rcode[sel]){const who=sel;rcode[who]={};db.collection('work/'+who+'/code').get().then(q=>{q.docs.forEach(x=>rcode[who][x.id]=x.data());refresh()}).catch(()=>{msg='The saved code did not load. Choose the module again to retry.';delete rcode[who]})}
 const d=works[sel],r=revs[sel],s=M.map((_,i)=>status(d,r,i+1));if(!selM)selM=(s.indexOf('submitted')+1)||(s.indexOf('progress')+1)||1;
 const n=selM,m=M[n-1],w=mod(d,n),c=count(d,n),key=sel+'/'+n,v=mod(r,n),f=draft[key]||{score:v.score||'',text:v.text||'',live:false},done=(k,a)=>a.filter((_,i)=>(w[k]||{})[i]).length;
 const nm=i=>{const a=works[i].name,b=names[i]?.name;return a&&b&&a!==b?`${a} (account: ${b})`:a||b||'Learner'};const nm2=i=>nm(i)+(i===uid?' (you)':'');
 const pool=[...m.topics.map(t=>`Explain “${t[0]}” with an example from your own app.`),...m.exercises.map(e=>`Show how you did this, and why: ${e}`),...m.questions.map(q=>`Without looking at your answer: ${q}`)],pick=()=>picks[key]=pool.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).slice(0,3).map(x=>x[1]);if(!picks[key])pick();
 app.innerHTML=`<div class="w rv"><div><h1 style="font-size:32px;margin-bottom:18px">Review work</h1><label class="f" for="who">Person</label><select id="who">${ids.map(i=>`<option value="${esc(i)}" ${i===sel?'selected':''}>${esc(nm2(i))}</option>`).join('')}</select><div class="list" style="margin-top:16px">${M.map((x,i)=>`<button data-m="${i+1}" aria-pressed="${i+1==n}"><span>${i+1}. ${esc(x.title)}</span><span class="st ${s[i]}">${s[i]=='none'?'':s[i]=='submitted'?'Review':L[s[i]]}</span></button>`).join('')}</div></div>
 <div><div class="hd"><h2>${n}. ${esc(m.title)}</h2>${st(s[n-1])}</div>
 <div class="facts"><span><b>${done('t',m.topics)}/${m.topics.length}</b>topics</span><span><b>${done('e',m.exercises)}/${m.exercises.length}</b>exercises</span><span><b>${done('b',m.steps)}/${m.steps.length}</b>build steps</span><span><b>${done('c',m.checks)}/${m.checks.length}</b>finished checks</span><span><b>${+w.f?.left||0}</b>left full screen</span><span><b>${+w.f?.paste||0}</b>paste attempts</span><span><b>${+w.f?.code||0}</b>large code pastes</span></div>
 ${[['link','Repository'],['demo','Live app or demo'],['notes','Notes']].map(([k,t])=>w[k]?`<div class="ans"><b>${t}</b><p>${k!='notes'&&safe(w[k])?`<a href="${esc(w[k])}">${esc(w[k])}</a>`:esc(w[k])}</p></div>`:'').join('')}
 ${m.questions.map((q,i)=>`<div class="ans"><b>${esc(q)}</b><p class="${(w.q||{})[i]?'':'mut'}">${esc((w.q||{})[i]||'No answer yet')}</p></div>`).join('')}
 <h3 style="margin-top:28px">Exercise results</h3>${m.exercises.map((q,i)=>`<div class="ans"><b>${esc(q)}</b><p class="${(w.x||{})[i]?'':'mut'}">${esc((w.x||{})[i]||((w.e||{})[i]?'Ticked, but no result written':'Not done yet'))}</p>${rcode[sel]?.[`m${n}-e${i}`]?.code?`<details style="margin-top:8px"><summary><b>Code (${esc(rcode[sel][`m${n}-e${i}`].lang)})</b></summary><pre style="margin-top:8px">${esc(rcode[sel][`m${n}-e${i}`].code)}</pre>${rcode[sel][`m${n}-e${i}`].out?`<p><b>Last output</b></p><pre style="margin-top:8px">${esc(rcode[sel][`m${n}-e${i}`].out)}</pre>`:''}</details>`:''}</div>`).join('')}
 <div class="form"><h3>Ask these live</h3><ul>${picks[key].map(x=>`<li>${esc(x)}</li>`).join('')}</ul><div class="acts"><button id="again">Pick three others</button><button id="ai">Suggest questions with AI</button></div><p class="mut" id="aim" role="status"></p></div>
 <div class="form"><h3>${w.sub?.no?'Your review':'Not submitted yet'}</h3>${w.sub?.no&&!editor&&!local?'<p>You are viewing this on the learner’s device. To approve or send feedback, open the platform from your own account.</p>':w.sub?.no?`<div><label class="f" for="score">Score</label><select id="score"><option value="">Choose a score</option>${['Needs a lot of help','Partly there','Meets the goal','Strong work','Could teach this'].map((t,i)=>`<option value="${i+1}" ${f.score==i+1?'selected':''}>${i+1} - ${t}</option>`).join('')}</select></div><div><label class="f" for="text">Feedback</label><textarea id="text" maxlength="4000">${esc(f.text)}</textarea></div><label class="ck" style="border:0;padding:0"><input type="checkbox" id="live" ${f.live?'checked':''}><span>They explained this work to me live</span></label><div class="acts"><button class="pri" id="ok">Approve module</button><button id="no">Ask for changes</button></div>`:'<p>You can review this module after it is submitted.</p>'}<p id="rmsg" role="status">${esc(msg)}</p></div>
 <p style="margin-top:32px" ${editor||local?'':'hidden'}><button id="del">${armed?'Press again to delete all of this person’s work':'Delete this person’s record'}</button></p></div></div>`;
 $('#who').onchange=e=>{sel=e.target.value;selM=null;msg='';armed=false;review()};
 app.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{selM=+b.dataset.m;delete rcode[sel];msg='';armed=false;review()});
 $('#ai').onclick=async e=>{const b=e.target;b.disabled=true;$('#aim').textContent='Reading the work…';const work=[...m.questions.map((q,i)=>q+'\n'+((w.q||{})[i]||'')),...m.exercises.map((q,i)=>q+'\n'+((w.x||{})[i]||'')+'\n'+(rcode[who0]?.[`m${n}-e${i}`]?.code||''))].join('\n\n');try{picks[key]=await questions(work);if(view()=='review'&&sel===who0&&selM===n){if($('#score'))keep();review()}}catch(x){if($('#aim')){$('#aim').textContent=x.message;b.disabled=false}}};
 const who0=sel;
 const keep=()=>draft[key]={score:$('#score').value,text:$('#text').value,live:$('#live').checked};$('#again').onclick=()=>{if($('#score'))keep();pick();review()};
 if($('#score')){$('#score').onchange=keep;$('#text').oninput=$('#live').onchange=keep;const go=async ok=>{keep();const g=draft[key];if(!g.score)return $('#rmsg').textContent='Choose a score first.';if(ok&&!g.live)return $('#rmsg').textContent='Ask the live questions first, then tick the box.';if(!ok&&!g.text.trim())return $('#rmsg').textContent='Write what needs to change.';if(!gotR)return $('#rmsg').textContent='Still loading earlier reviews. Try again shortly.';
  $('#ok').disabled=$('#no').disabled=true;const who=sel,p={m:{[n]:{ok,live:g.live,score:+g.score,text:g.text.trim(),no:w.sub.no,at:new Date().toISOString()}}};
  try{if(who==='device'){mine=merge(mine,p);if(!lsSet('-review',mine))throw 0}else{const ref=db.doc('reviews/'+who);await(revs[who]?ref.update(p):ref.set(p))}revs[who]=merge(revs[who],p);delete draft[key];msg=ok?'Approved. The learner can see your feedback.':'Sent back with your feedback.'}catch{msg='The review was not saved. Try again.'}if(view()=='review')review()};
  $('#ok').onclick=()=>go(true);$('#no').onclick=()=>go(false)}
 $('#del').onclick=async()=>{if(!armed){armed=true;return review()}armed=false;const who=sel;if(who==='device'){for(const k of['','-code','-codecopy','-copy','-review','-cdraft'])lsSet(k,null);server={};mine={};codes={};cdraft={};works={};revs={};delete rcode[who];return review()}try{const q=await db.collection('work/'+who+'/code').get();for(const x of q.docs)await db.doc('work/'+who+'/code/'+x.id).delete();await db.doc('work/'+who).delete();delete rcode[who];if(who===uid){codes={};lsSet('-codecopy',null)}if(revs[who])await db.doc('reviews/'+who).delete()}catch{msg='The record was not deleted. Try again.'}review()}}
async function people(){const ids=Object.keys(works);if(user&&ids.length)names=await user.profiles(ids);refresh()}
function refresh(){const v=view();if(v=='review'){if(app.contains(document.activeElement)&&/TEXTAREA|SELECT/.test(document.activeElement.tagName))dirty=true;else{dirty=false;review()}}else if(v=='overview'){if(app.contains(document.activeElement)&&document.activeElement.tagName=='SELECT')dirty=true;else{dirty=false;overview()}}else if(v=='home')home();else sync();gate()}
let board;const overview=()=>(board??=admin({M,LS,L,esc,mod,count,status,stepsOf,loadCode:async i=>Object.fromEntries((await db.collection('work/'+i+'/code').get()).docs.map(x=>[x.id,x.data()])),openReview:(i,n)=>{sel=i;selM=n;msg='';armed=false;location.hash='review'}}))({works,revs,names,uid,ready:gotW});
function gate(){const rv=desk(),need0=rv?!unlocked:!bypass&&!focused,d=me(),g=$('#gate');g.hidden=!need0;app.style.visibility=need0?'hidden':'';app.inert=need0;$('header').inert=need0;$('#bench').inert=need0;$('#pause').hidden=!focused||desk();if(!need0)return;
 const f=$('#gf'),st0=!loaded?'load':!d.name||rename?'name':'back',k=[st0,why,mentor,d.name].join('|');if(f.dataset.k===k)return;f.dataset.k=k;
 f.innerHTML=`<img src="${$('header img').src}" alt="Brilworks">`+(st0=='load'?'<h1>Opening your training</h1><p>Loading your saved work…</p>':`<h1>${st0=='name'?'What is your name?':why=='pause'?'Paused for outside work':why=='left'?'You left full screen':`Welcome, ${esc(d.name)}`}</h1>
 ${st0=='name'?'<div><label class="f" for="nm">Your full name</label><input id="nm" autocomplete="name" maxlength="60" required></div>':why=='pause'?'<p>Use Git, Docker, your editor or your phone as long as you need. This is not counted.</p>':why=='left'?'<p>The lesson is hidden until you return. If you were inside a module, this was counted. Press “Use outside tools” when you need another window.</p>':''}
 ${why?'':`<ul><li>Lessons and answers are shown only in full screen. Leaving is counted, and your mentor sees the count.</li><li>Code the practice exercises in the built-in editor. For Git, Docker or your real project, press “Use outside tools” first. That is not counted.</li><li>Your active time in each module is recorded, and your mentor can see it. It stops when you are not active.</li><li>Write the answers yourself, without AI. Pasting is off there, and large pastes into the code editor are counted.</li><li>You may use AI while coding, if you can explain every line.</li><li>Your mentor will ask you to explain your work live, and may use AI to prepare questions from it.</li></ul>`}
 <div class="acts"><button class="pri">${st0=='name'?'Start in full screen':'Continue in full screen'}</button>${st0=='back'&&!why?`<button type="button" id="ren">Change name</button>`:''}</div><p class="bad" id="gm" role="alert"></p>`);
 if($('#nm')){$('#nm').value=d.name||'';$('#nm').focus()}if($('#ren'))$('#ren').onclick=()=>{rename=true;gate()};}
$('#gf').onsubmit=async e=>{e.preventDefault();
 if(!loaded)return;const i=$('#nm'),nm=i&&i.value.trim().replace(/\s+/g,' ');if(i&&nm.length<2)return $('#gm').textContent='Enter your full name.';
 try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen()}catch{return $('#gm').textContent='Full screen is not available here. Open this page in Chrome or Edge on a computer.'}
 if(outAt&&why=='pause'){const s=Math.round((Date.now()-outAt)/1000);if(s<=OUT&&!editor)quiet({m:{[outN]:{out:(mod(me(),outN).out||0)+s}},last:new Date().toISOString()})}outAt=0;act=beat=Date.now();
 focused=true;paused=false;why='';rename=false;since=Date.now();if(nm)raw({name:nm});if(nm||shown!==location.hash||typeof view()!='number')render();else{gate();sync()}};
// Active time: counted only while a module is open in front of a person who is reading, typing or watching.
const IDLE=120,OUT=3*3600;let act=Date.now(),beat=Date.now(),acc={},fresh={},outAt=0,outN=0;
for(const x of['pointerdown','pointermove','keydown','wheel','touchstart','scroll'])addEventListener(x,()=>act=Date.now(),{passive:true,capture:true});
const quiet=p=>{if(local){server=merge(server,p);keepLocal()}else{pending=merge(pending,p);copy();clearTimeout(timer);timer=setTimeout(flush,500)}};
function count5(){const now=Date.now(),s=Math.min(10,(now-beat)/1000);beat=now;const at=/^#module-(\d+)\/([a-z]+(?:-\d+)?)$/.exec(shown||''),n=+at?.[1],v=$('#vid');if(editor||ro||!loaded||!focused||document.hidden||!M[n-1]||!isOpen(n)||!(v&&!v.paused)&&now-act>IDLE*1000)return;
 const w=mod(me(),n);fresh[n]??=!w.time&&!w.sub&&!count(me(),n).a;const d=new Date(),day=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,k=[n,at[2],day,d.getHours()].join('|');acc[k]=(acc[k]||0)+s}
function keepTime(){count5();const e=Object.entries(acc);if(!e.length||ro)return;acc={};const d=me(),p={m:{},act:{},last:new Date().toISOString()},add=(o,k,b,s)=>o[k]=Math.round(((o[k]??b??0)+s)*10)/10;
 for(const [k,s] of e){const [n,step,day,h]=k.split('|'),w=mod(d,n),t=p.m[n]??={time:{}};add(t.time,step,w.time?.[step],s);if(!w.time&&fresh[n])t.full=true;add(p.act[day]??={},h,d.act?.[day]?.[h],s)}quiet(p)}
setInterval(count5,5000);setInterval(keepTime,60000);
function leave(counted){if(!focused)return;keepTime();const n=view();outAt=!counted&&typeof n=='number'?Date.now():0;outN=n;focused=false;$('#vid')?.pause();saveCode();why=counted?'left':'pause';if(counted&&typeof n=='number'&&isOpen(n)){bump(n,'left');flush()}gate()}
$('#bpause').onclick=()=>$('#pause').click();$('#pause').onclick=()=>{leave(false);if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&!desk())leave(true)});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!desk())leave(true)});
addEventListener('blur',()=>setTimeout(()=>{if(!document.hasFocus()&&Date.now()-since>1500&&!desk())leave(true)},300));
app.addEventListener('click',e=>{if(e.target.closest('a[href^="http"]')&&!desk())leave(false)},true);
for(const x of['paste','drop'])app.addEventListener(x,e=>{if(e.target.dataset?.g!='q'||bypass)return;e.preventDefault();const n=view();bump(n,'paste');let p=e.target.nextElementSibling;if(!p){p=document.createElement('p');p.className='mut';p.setAttribute('role','status');e.target.after(p)}p.textContent='Pasting is off here. Type the answer in your own words.'});

const LG={python:'Python',sql:'SQL',javascript:'JavaScript',typescript:'TypeScript',react:'React',html:'HTML and CSS'},CDN='https://cdn.jsdelivr.net/npm/',MODE={python:'python',sql:'text/x-sql',javascript:'javascript',typescript:'text/typescript',react:'text/typescript-jsx',html:'htmlmixed'};
$('#blang').innerHTML=Object.entries(LG).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
const load=(u,css)=>new Promise((ok,no)=>{const e=document.createElement(css?'link':'script');if(css){e.rel='stylesheet';e.href=CDN+u}else e.src=CDN+u;e.onload=ok;e.onerror=no;document.head.append(e)});
let lib,shown=null;const libs=()=>lib??=(async()=>{const v='codemirror@5.65.16/';await Promise.all([load(v+'lib/codemirror.css',1),load(v+'theme/material-darker.css',1),load(v+'lib/codemirror.js')]);for(const m of['python/python','sql/sql','javascript/javascript','xml/xml','css/css'])await load(v+'mode/'+m+'.js');await load(v+'mode/htmlmixed/htmlmixed.js');await load(v+'mode/jsx/jsx.js')})().catch(()=>{});
const first=()=>{const k=bid.split('-')[1],x=k=='s'?null:LS[bid.slice(1).split('-')[0]-1]?.x?.[k.slice(1)];return x?{lang:x.l,code:x.c}:{lang:'python',code:''}};
const getC=()=>cm.getValue(),setC=t=>cm.setValue(t);
const cstate=()=>({lang:$('#blang').value,code:getC().slice(0,60000),out:$('#bpre').textContent.slice(0,3000)});
function touch(){if(!bid)return;cdraft[bid]=cstate();if(!local)lsSet('-cdraft',cdraft);$('#bsave').textContent='Saving…';clearTimeout(ct);ct=setTimeout(saveCode,900)}
let cbusy=false;async function saveCode(){clearTimeout(ct);if(cbusy)return;const id=Object.keys(cdraft)[0];if(!id)return;const d=cdraft[id];cbusy=true;
 try{if(local){const a=JSON.parse(localStorage.getItem(KEY+'-code')||'{}');a[id]=d;localStorage.setItem(KEY+'-code',JSON.stringify(a))}else await db.doc('work/'+uid+'/code/'+id).set(d);codes[id]=d;if(cdraft[id]===d)delete cdraft[id];if(!local){lsSet('-cdraft',has(cdraft)?cdraft:null);lsSet('-codecopy',{...lsGet('-codecopy',{}),[id]:d})}$('#bsave').textContent=has(cdraft)?'Saving…':'Code saved'}catch{$('#bsave').textContent='Code not saved yet. Trying again.';ct=setTimeout(saveCode,8000)}
 cbusy=false;if(has(cdraft)&&!$('#bsave').textContent.startsWith('Code not'))ct=setTimeout(saveCode,300)}
async function openBench(n,k){$('#vid')?.pause();const id=`m${n}-${k}`,m=M[n-1],l=LS[n-1],i=+k.slice(1);bid=null;$('#bench').hidden=false;document.body.style.overflow='hidden';$('#btitle').textContent=k=='s'?'Scratch pad':`Exercise ${i+1}`;$('#bsave').textContent='Loading…';
 $('#btask').innerHTML=(k=='s'?'<h3>Try anything</h3><p>Use this space for the small tasks in the lessons. Choose a language, write code and press Run.</p>':`<h3>${esc(m.exercises[i])}</h3><p><b>How to do it:</b> ${rich(l.e[i][0])}</p><p><b>You are done when:</b> ${rich(l.e[i][1])}</p>`)+'<p class="mut" id="btip"></p>';
 if(!codes[id]&&!cdraft[id]){try{if(local)Object.assign(codes,lsGet('-codecopy',{}),lsGet('-code',{}));else{const s=await db.doc('work/'+uid+'/code/'+id).get();if(s.exists)codes[id]=s.data()}}catch{$('#bsave').textContent='Your saved code did not load. Go back and open it again.';return}}
 await libs();if(!cm){const h=$('#bcode');if(self.CodeMirror){cm=self.CodeMirror(h,{theme:'material-darker',lineNumbers:true,indentUnit:4,lineWrapping:true,extraKeys:{'Ctrl-Enter':run,'Cmd-Enter':run,Tab:c=>c.somethingSelected()?c.indentSelection('add'):c.replaceSelection(' '.repeat(c.getOption('indentUnit')))}});cm.getInputField().setAttribute('aria-label','Code');cm.on('change',(c,e)=>{if(e.origin!='setValue')touch()});cm.on('beforeChange',(c,e)=>{if(e.origin=='paste')pasted(e.text.join('\n'))})}
  else{h.innerHTML='<textarea id="plain" aria-label="Code" spellcheck="false"></textarea>';const t=h.firstChild;t.oninput=touch;t.onpaste=e=>pasted(e.clipboardData?.getData('text')||'');cm={getValue:()=>t.value,setValue:v=>t.value=v,setOption(){},refresh(){},focus:()=>t.focus()}}}
 bid=id;const d=cdraft[id]||codes[id]||first();$('#blang').value=LG[d.lang]?d.lang:'python';lang();setC(d.code||'');out(d.out||'');$('#bsave').textContent=codes[id]?'Code saved':'';cm.refresh();cm.focus()}
function pasted(t){const a=t.trim(),n=view();if(a.length>80&&a!==copied&&!getC().includes(a)&&typeof n=='number')bump(n,'code')}
for(const x of['copy','cut'])$('#bench').addEventListener(x,()=>{copied=(cm?.getSelection?.()||getSelection().toString()).trim()},true);
function lang(){const l=$('#blang').value;cm.setOption('mode',MODE[l]);cm.setOption('indentUnit',l=='python'?4:2);$('#btip').textContent={python:'Python runs in your browser with the standard library. Packages such as pandas, FastAPI or pydantic need your own computer. There is no input().',sql:'This runs on SQLite. Most queries also work in PostgreSQL, with small differences.',typescript:'Types are removed before running, not checked. Your own editor or tsc finds type errors.',react:'Write a component called App. React hooks are ready to use without imports.'}[l]||''}
const out=t=>{$('#bpre').textContent=t;$('#bpre').hidden=false;$('#bframe').hidden=true};
function add(t){const p=$('#bpre');if(p.textContent.length<40000)p.textContent+=t;p.scrollTop=p.scrollHeight}
function stop(t){clearTimeout(jt);job?.terminate();job=null;$('#brun').disabled=false;$('#bstop').hidden=true;if(t)add(t);if(bid)touch()}
function run(){if(!bid||$('#brun').disabled)return;const l=$('#blang').value,c=getC();if(l=='react'||l=='html')return preview(l,c);out('');$('#brun').disabled=true;$('#bstop').hidden=false;$('#bsave').textContent='Starting…';
 let w;try{w=job=new Worker('runner.js')}catch{return stop('The code runner could not start in this browser.\n')}
 jt=setTimeout(()=>stop('The code runner did not load. Check your connection and run again.\n'),60000);
 w.onmessage=({data:d})=>{if(w!==job)return;if(d.ready){clearTimeout(jt);jt=setTimeout(()=>stop('\nStopped: the code ran for too long. Look for a loop that never ends.\n'),15000)}if(d.out)add(d.out);if(d.done){if(!$('#bpre').textContent)add('Finished with no output. Use print or console.log to show a value.\n');stop()}};
 w.onerror=e=>{e.preventDefault();if(w===job)stop('The code runner stopped: '+(e.message||'it could not load')+'\n')};w.postMessage({lang:l,code:c})}
async function preview(l,c){let h=c;out('');const tell="onerror=(m)=>{parent.postMessage({bench:String(m)},'*')};";
 if(l=='react'){$('#bsave').textContent='Starting…';try{self.ts||await load('typescript@5.4.5/lib/typescript.js')}catch{return out('The React runner did not load. Check your connection and run again.')}
  const r=self.ts.transpileModule(c.replace(/^\s*import\s.*?from\s*["']react["'];?\s*$/gm,'').replace(/export\s+default\s+/g,'').replace(/^export\s+/gm,''),{fileName:'app.tsx',reportDiagnostics:true,compilerOptions:{jsx:'react',target:'ES2020',module:'ESNext'}});
  if(r.diagnostics.length){touch();return out(r.diagnostics.map(d=>'Syntax error: '+self.ts.flattenDiagnosticMessageText(d.messageText,'\n')).join('\n'))}
  h=`<!DOCTYPE html><style>body{font:16px/1.5 system-ui;padding:16px;margin:0}</style><div id="root"></div><script>${tell}<\/script><script src="${CDN}react@18.3.1/umd/react.development.js" crossorigin><\/script><script src="${CDN}react-dom@18.3.1/umd/react-dom.development.js" crossorigin><\/script><script>const {useState,useEffect,useRef,useMemo,useCallback,useReducer,useContext,createContext}=React;${r.outputText.replace(/<\/script/gi,'<\\/script').replace(/^export\s*\{\s*\};?\s*$/m,'')}\n;ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(App))<\/script>`}
 else h=`<script>${tell}<\/script>`+c;
 $('#bframe').srcdoc=h;$('#bframe').hidden=false;$('#bpre').hidden=true;touch()}
addEventListener('message',e=>{if(e.source===$('#bframe').contentWindow&&typeof e.data?.bench=='string'){out(e.data.bench.slice(0,2000));touch()}});
$('#brun').onclick=run;$('#bstop').onclick=()=>stop('\nStopped.\n');$('#blang').onchange=()=>{lang();touch()};
$('#breset').onclick=e=>{const b=e.target;if(b.dataset.a){delete b.dataset.a;b.textContent='Reset code';if(!bid)return;const f=first();$('#blang').value=f.lang;lang();setC(f.code);out('');touch()}else{b.dataset.a=1;b.textContent='Press again to reset';setTimeout(()=>{delete b.dataset.a;b.textContent='Reset code'},4000)}};
function closeBench(){if($('#bench').hidden)return;stop();saveCode();bid=null;$('#bframe').srcdoc='';$('#bench').hidden=true;document.body.style.overflow=''}
$('#bclose').onclick=closeBench;
function render(){{const n=view();if(typeof n=='number'&&loaded&&!stepId()&&isOpen(n))history.replaceState(null,'',`#module-${n}/${resume(n)}`)}shown=location.hash;gate();$('#who0').textContent=me().name||'';const v=view();$('#nav').children[0].toggleAttribute('aria-current',!desk());$('#navo').toggleAttribute('aria-current',v=='overview');$('#navr').toggleAttribute('aria-current',v=='review');v=='home'?home():v=='review'?review():v=='overview'?overview():module(v)}
app.addEventListener('input',e=>{const t=e.target,n=view();if(typeof n!='number')return;if(t.dataset.g)put(n,{[t.dataset.g]:{[t.dataset.i]:t.type=='checkbox'?t.checked:t.value}});else if(t.dataset.k)put(n,{[t.dataset.k]:t.value.trimStart()})});
app.addEventListener('focusout',()=>{if(dirty)setTimeout(refresh,250)});
addEventListener('hashchange',()=>{count5();closeBench();act=Date.now();render();scrollTo(0,0);$('#app h1')?.focus({preventScroll:true})});addEventListener('display',()=>cm?.refresh());addEventListener('pagehide',()=>{keepTime();flush();saveCode()});document.addEventListener('visibilitychange',()=>document.hidden&&flush());

async function start(d){pending=d?.pending||{};cdraft=d?.cdraft||{};draft=d?.draft||{};sel=d?.sel||null;selM=d?.selM||null;render();
  ({db,user}=services);uid=user?await user.id():null;
 if(!db||!uid)return goLocal()
 editor=mentor=await user.canEdit();if(editor){unlocked=bypass=true;$('#navr').hidden=$('#navo').hidden=false;if(!location.hash)location.hash='overview'}const w=await user.can('data.write');if(w===false)return goLocal();const cp=lsGet('-copy',null),mineCopy=cp?.uid===uid?cp:null,slow=setTimeout(()=>{if(mineCopy){server=mineCopy.data||{};pending=merge(mineCopy.unsent,pending);exists=offline=loaded=true;ro=false;save('Saved on this device');note('You are working from the copy on this device. It will be sent online when the connection returns.');return render()}save('Not connected');note('Saved work cannot be reached yet. This page will keep trying.')},10000);
 const bad=()=>{clearTimeout(slow);ro=true;save('Not connected');note('The online connection was lost. Your work is still on this device. Open the page again to continue.');render()};
 db.doc('work/'+uid).onSnapshot(s=>{if(local||!s.exists&&s.metadata.fromCache)return;server=s.exists?JSON.parse(JSON.stringify(s.data())):{};exists=s.exists;
  if(!loaded){loaded=true;clearTimeout(slow);ro=false;note('');save(SAVED);const o=lsGet('',null);if(o&&(!server.name||!o.name||o.name===server.name)){pending=merge(o,pending);cdraft={...lsGet('-code',{}),...cdraft};lsSet('',null);lsSet('-code',null);lsSet('-review',null)}if(mineCopy&&has(mineCopy.unsent||{}))pending=merge(mineCopy.unsent,pending);cdraft={...(mineCopy?lsGet('-cdraft',{}):{}),...cdraft};copy();render();flush();saveCode()}else{if(offline&&!s.metadata.fromCache){offline=false;clearTimeout(slow);note('');flush()}copy();refresh()}},bad);
 db.doc('reviews/'+uid).onSnapshot(s=>{mine=s.exists?s.data():{};refresh()},()=>{});
 if(editor){db.collection('work').onSnapshot(s=>{works={};s.docs.forEach(x=>works[x.id]=x.data());gotW=!s.metadata.fromCache;people()},()=>{});db.collection('reviews').onSnapshot(s=>{revs={};s.docs.forEach(x=>revs[x.id]=x.data());gotR=!s.metadata.fromCache;refresh()},()=>{})}
 render()}
$('#out').onclick=async()=>{keepTime();while(busy)await new Promise(z=>setTimeout(z,50));await flush();await saveCode();signOut()};
start();
}
