// Page logic. build.py inserts `const DATA = {...}` before this file.
const POOL_ORDER=["De Blinkerd","Het Hofbad","De Houtzagerij","Overbosch","De Waterthor","Het Zuiderpark"];
const KINDS=[
  {id:"free", label:"Free swim", nl:"Vrijzwemmen"},
  {id:"lap", label:"Lap swim", nl:"Banenzwemmen"},
  {id:"kids", label:"Babies & toddlers", nl:"Teddybeer / zwangerschap"},
  {id:"fit", label:"Aqua fitness & lessons", nl:"Aqua…"},
  {id:"fun", label:"Fun & events", nl:"AquaFun, disco…"},
  {id:"other", label:"Naturist", nl:"Naturistenzwemmen"},
];
function kindOf(t){
  if(/naturist/i.test(t)) return "other";
  if(/disco|aquafun|zeemeermin|VR zwemmen|speel-in|marathon/i.test(t)) return "fun";
  if(/^vrij ?zwemmen/i.test(t)) return "free";
  if(/banenzwemmen/i.test(t)) return "lap";
  if(/teddybeer|zwangerschap/i.test(t)) return "kids";
  return "fit";
}
const iso=d=>d.toISOString().slice(0,10);
const WDL=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const MO=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const P=[...POOL_ORDER, ...DATA.P.filter(p=>!POOL_ORDER.includes(p)).sort()];
const byDate={};
for(const [d,rows] of Object.entries(DATA.D)){
  byDate[d]=rows.map(([st,en,ti,pi,ci,ui])=>({st,en,title:DATA.T[ti],pool:P.indexOf(DATA.P[pi]),note:DATA.C[ci],url:DATA.U[ui],kind:kindOf(DATA.T[ti])}))
    .sort((a,b)=>a.st.localeCompare(b.st)||a.en.localeCompare(b.en));
}
const dates=Object.keys(byDate).filter(d=>byDate[d].length).sort();

function nowAmsterdam(){
  const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Amsterdam",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());
  const g=k=>p.find(x=>x.type===k).value;
  return {date:`${g("year")}-${g("month")}-${g("day")}`, hm:(g("hour")==="24"?"00":g("hour"))+g("minute")};
}
const NOW=nowAmsterdam();
const FIRST=DATA.from, LAST=dates[dates.length-1]||DATA.from;
// Last day with a full schedule; a few weekly sessions are listed further ahead.
const FULL=[...dates].reverse().find(d=>byDate[d].length>=5)||LAST;

// Weeks run Monday to Sunday, from the week the data starts to the last published day.
const day0=Date.parse((NOW.date>FIRST?NOW.date:FIRST)+"T00:00Z"), mon0=day0-((new Date(day0).getUTCDay()+6)%7)*864e5;
const weeks=[]; for(let t=mon0; t<=Date.parse(LAST+"T00:00Z"); t+=7*864e5) weeks.push([...Array(7)].map((_,i)=>iso(new Date(t+i*864e5))));
if(!weeks.length) weeks.push([...Array(7)].map((_,i)=>iso(new Date(mon0+i*864e5))));
const curWeek=Math.max(0, weeks.findIndex(w=>w.includes(NOW.date)));
const hasToday=weeks.some(w=>w.includes(NOW.date));
const weekNo=d=>{const t=new Date(d+"T00:00Z"); t.setUTCDate(t.getUTCDate()+3-((t.getUTCDay()+6)%7)); const y=new Date(Date.UTC(t.getUTCFullYear(),0,4)); return 1+Math.round(((t-y)/864e5-3+((y.getUTCDay()+6)%7))/7);};
const span=w=>{const a=new Date(w[0]+"T12:00Z"), b=new Date(w[6]+"T12:00Z"); return a.getUTCMonth()===b.getUTCMonth()?`${a.getUTCDate()}–${b.getUTCDate()} ${MO[b.getUTCMonth()]}`:`${a.getUTCDate()} ${MO[a.getUTCMonth()]} – ${b.getUTCDate()} ${MO[b.getUTCMonth()]}`;};
const weekLabel=i=>hasToday&&i===curWeek?"This week":hasToday&&i===curWeek+1?"Next week":"Week "+weekNo(weeks[i][0]);
const longDate=d=>{const t=new Date(d+"T12:00Z"); return `${t.getUTCDate()} ${MO[t.getUTCMonth()]}`;};

const defaults={week:curWeek, pools:P.map((_,i)=>i), kinds:KINDS.map(k=>k.id), hidepast:false};
let collapsed=false;
let st={...defaults};
try{ const saved=JSON.parse(localStorage.getItem("zwemtijden")||"null"); if(saved){ st={...st, pools:(saved.pools||st.pools).filter(i=>i<P.length), kinds:saved.kinds||st.kinds, hidepast:!!saved.hidepast}; if(!st.pools.length) st.pools=defaults.pools; collapsed=!!saved.collapsed; } }catch(e){}
// Pool names are saved too, so choices survive if the city adds or reorders pools.
const save=()=>{ try{ localStorage.setItem("zwemtijden", JSON.stringify({pools:st.pools,poolNames:st.pools.map(i=>P[i]),kinds:st.kinds,hidepast:st.hidepast,collapsed})); }catch(e){} };
try{ const saved=JSON.parse(localStorage.getItem("zwemtijden")||"null"); if(saved&&saved.poolNames){ const idx=saved.poolNames.map(n=>P.indexOf(n)).filter(i=>i>=0); if(idx.length) st.pools=idx.sort((a,b)=>a-b); } }catch(e){}

const $=id=>document.getElementById(id);
const fmt=hm=>hm.slice(0,2)+":"+hm.slice(2);
const esc=s=>s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

$("sub").innerHTML=`Every swimming session in The Hague's municipal pools, by week and pool. From <a href="https://www.denhaag.nl/nl/sport/zwemmen-en-zwembaden/openingstijden-haagse-zwembaden/" target="_blank" rel="noopener">denhaag.nl</a>, updated ${esc(DATA.updatedLabel)}. Times are published up to ${longDate(FULL)}.`;

function buildWeeks(){
  $("weeks").innerHTML=weeks.map((w,i)=>`<button type="button" class="wk" data-w="${i}" id="w-${i}"><span class="wl">${weekLabel(i)}</span><span class="wd">${span(w)}</span></button>`).join("");
  $("weeks").addEventListener("click",e=>{const b=e.target.closest(".wk"); if(!b) return; st.week=+b.dataset.w; render();});
}
function buildChips(){
  $("kinds").insertAdjacentHTML("beforeend", KINDS.map(k=>`<button type="button" class="chip" data-k="${k.id}" id="k-${k.id}" title="${esc(k.nl)}" style="--dot:var(--c-${k.id})"><span class="dot"></span>${k.label}</button>`).join(""));
  $("pools").insertAdjacentHTML("beforeend", P.map((p,i)=>`<button type="button" class="chip" data-p="${i}" id="p-${i}">${esc(p)}</button>`).join(""));
  $("kinds").addEventListener("click",e=>{const b=e.target.closest("[data-k]"); if(!b) return; toggle("kinds",b.dataset.k);});
  $("pools").addEventListener("click",e=>{const b=e.target.closest("[data-p]"); if(!b) return; toggle("pools",+b.dataset.p);});
  $("hidepast").addEventListener("change",e=>{st.hidepast=e.target.checked; save(); render();});
  $("reset").addEventListener("click",()=>{st={...defaults}; save(); render();});
  $("ftoggle").addEventListener("click",()=>{collapsed=!collapsed; save(); render();});
}
// Click toggles one; if everything is on, the first click isolates that item instead.
function toggle(key,val){
  const all = key==="kinds"?KINDS.map(k=>k.id):P.map((_,i)=>i);
  let cur=st[key];
  if(cur.length===all.length) cur=[val];
  else if(cur.includes(val)) cur=cur.filter(x=>x!==val);
  else cur=[...cur,val];
  if(!cur.length) cur=all;
  st[key]=all.filter(x=>cur.includes(x)); save(); render();
}

function render(){
  const days=weeks[st.week];
  document.querySelectorAll(".wk").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.w===st.week));
  const allK=st.kinds.length===KINDS.length, allP=st.pools.length===P.length;
  document.querySelectorAll("[data-k]").forEach(b=>b.setAttribute("aria-pressed",allK||st.kinds.includes(b.dataset.k)?"true":"false"));
  document.querySelectorAll("[data-p]").forEach(b=>b.setAttribute("aria-pressed",allP||st.pools.includes(+b.dataset.p)?"true":"false"));
  $("hidepast").checked=st.hidepast;
  $("ftoggle").setAttribute("aria-expanded", String(!collapsed));
  $("fbody").hidden=collapsed;
  const kSum=allK?"All activities":st.kinds.map(k=>KINDS.find(x=>x.id===k).label).join(", ");
  const pSum=allP?"all pools":st.pools.map(i=>P[i]).join(", ");
  $("fsummary").textContent=`${kSum} · ${pSum}${st.hidepast?" · finished hidden":""}`;

  const pools=st.pools;
  let html=`<div class="head" style="--n:${pools.length}"><div></div>${pools.map(p=>`<div>${esc(P[p])}</div>`).join("")}</div>`;
  let total=0;
  for(const d of days){
    const dt=new Date(d+"T12:00Z"), isToday=d===NOW.date, pastDay=d<NOW.date;
    if(pastDay && st.hidepast) continue;
    html+=`<section class="dayrow${isToday?" today":""}" style="--n:${pools.length}"><div class="dlabel"><div class="dname">${WDL[dt.getUTCDay()]}</div><div class="ddate">${dt.getUTCDate()} ${MO[dt.getUTCMonth()]}</div></div>`;
    if(d>FULL && !(byDate[d]||[]).length){ html+=`<div class="msg">Not published yet.</div></section>`; continue; }
    const list=(byDate[d]||[]).filter(s=>st.kinds.includes(s.kind));
    if(!(byDate[d]||[]).length){ html+=`<div class="msg">${pastDay?"This day has passed.":"No sessions. The pools are closed."}</div></section>`; continue; }
    for(const p of pools){
      const items=list.filter(s=>s.pool===p).map(s=>{
        const past = pastDay || (isToday && s.en<=NOW.hm);
        const now = isToday && s.st<=NOW.hm && s.en>NOW.hm;
        if(past && st.hidepast) return "";
        return `<a class="s k-${s.kind}${past?" past":""}${now?" now":""}" href="${esc(s.url)}" target="_blank" rel="noopener"><span class="t">${fmt(s.st)}–${fmt(s.en)}</span><span class="n">${esc(s.title)}</span>${s.note?`<span class="c">${esc(s.note)}</span>`:""}</a>`;
      }).filter(Boolean);
      total+=items.length;
      html+=`<div class="cell${items.length?"":" is-empty"}"><span class="cell-pool">${esc(P[p])}</span>${items.length?items.join(""):`<span class="empty">–</span>`}</div>`;
    }
    html+=`</section>`;
  }
  if(!total) html+=`<p class="nores">No sessions match these filters this week. Try another activity or pool, or press Show everything.</p>`;
  $("grid").innerHTML=html;
}

buildWeeks(); buildChips(); render();
if("serviceWorker" in navigator && location.protocol==="https:") navigator.serviceWorker.register("sw.js").catch(()=>{});
