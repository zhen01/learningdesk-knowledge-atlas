
/* Living map: canonical concepts, multiple placements, source-backed detail. */
let livingList=false,livingFocus=null,livingDepth=2;
const livingOldTree=tree,livingOldDetail=renderDetail;
const latestEvidence=id=>(data.concept_evidence||[]).find(e=>e.concept===id);
function livingLeaves(n){return n.kind==='concept'?[n.id]:[...new Set(children(n.id).flatMap(livingLeaves))]}
function livingStats(ids){let es=ids.map(latestEvidence).filter(Boolean);return {coverage:es.length,total:ids.length,reviewed:es.filter(e=>e.assessor==='codex').length,score:ids.length?Math.round(es.reduce((s,e)=>s+e.level,0)/ids.length/5*100):0}}
function livingLabel(n){let s=livingStats(livingLeaves(n));return s.coverage?s.score+'% · '+s.coverage+'/'+s.total+' assessed':'Not assessed · '+s.total+' concepts'}
tree=function(){
 if(livingList){livingOldTree();$('content').insertAdjacentHTML('afterbegin','<button id="livingMode">Open visual atlas</button>');$('livingMode').onclick=()=>{livingList=false;tree()};return}
 const roots=domains().filter(n=>(!filter||n.id===filter)&&matches(n));
 if(livingFocus&&!node(livingFocus))livingFocus=null;
 const focus=node(livingFocus),top=focus?[focus]:roots;
 $('content').innerHTML=intro('LIVING KNOWLEDGE ATLAS','Explore what you know.','Zoom, drag and open branches. Mastery reflects recorded evidence, not reading completion.')+
 '<div style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0"><button id="livingMode">List view</button><button id="livingHome">All domains</button><button id="livingBack">Up one level</button><label>Depth <select id="livingDepth"><option>1</option><option>2</option><option>3</option><option>4</option></select></label><button data-refresh>Refresh indexed knowledge</button></div>'+
 '<p class="muted">Green: L4–5 · Blue: L2–3 · Amber: L1 · Gray: unassessed or L0. AI-reviewed and self-reported evidence are distinguished in the inspector.</p>'+
 '<div style="position:relative;border:1px solid #dbe2eb;border-radius:16px;background:radial-gradient(#cbd5e1 0.8px,transparent 0.8px) 0 0/18px 18px,#f8fafc;overflow:hidden"><svg id="livingSvg" style="display:block;width:100%;height:clamp(420px,65vh,760px);touch-action:none;cursor:grab" aria-label="Zoomable knowledge tree"><g id="livingNetwork"></g></svg><div style="position:absolute;bottom:12px;right:12px;display:flex;gap:6px"><button id="livingMinus">−</button><button id="livingFit">Fit</button><button id="livingPlus">+</button></div></div><p class="muted">Click a concept to inspect evidence. Click a branch to focus. New material: import, then run Index with Codex. Refresh to see the updated map.</p>';
 $('livingDepth').value=livingDepth;$('livingDepth').onchange=e=>{livingDepth=+e.target.value;tree()};
 $('livingMode').onclick=()=>{livingList=true;tree()};
 $('livingHome').onclick=()=>{livingFocus=null;filter=null;tree()};
 $('livingBack').disabled=!focus;$('livingBack').onclick=()=>{livingFocus=focus?.parent||null;tree()};
 const svg=$('livingSvg'),g=$('livingNetwork'),points=[],edges=[];
 let nextY=0;
 function place(n,d,parent,path){
   const item={n,x:24+d*270,y:0,parent,path};points.push(item);
   let kids=d<livingDepth?children(n.id).filter(matches):[];
   if(kids.length){let ps=kids.map((k,i)=>place(k,d+1,item,path+'-'+i));item.y=(ps[0].y+ps.at(-1).y)/2}else{item.y=30+nextY;nextY+=92}
   if(parent)edges.push([parent,item]);return item
 }
 top.forEach((n,i)=>place(n,0,null,String(i)));
 const W=Math.max(360,...points.map(p=>p.x+246)),H=Math.max(360,nextY+50);
 if(!points.length){g.innerHTML='<text x="24" y="65" fill="#64748b">Import and index materials to begin your atlas.</text>'}
 else {
 const lines=edges.map(([a,b])=>'<path d="M'+(a.x+224)+' '+(a.y+31)+' C'+(a.x+245)+' '+(a.y+31)+' '+(b.x-22)+' '+(b.y+31)+' '+b.x+' '+(b.y+31)+'" fill="none" stroke="'+color(root(b.n.id)||b.n.id)+'" stroke-opacity=".45" stroke-width="2"/>').join('');
 const cards=points.map(p=>{let n=p.n,leaf=n.kind==='concept',e=latestEvidence(n.id),s=livingStats(livingLeaves(n)),c=color(root(n.id)||n.id),dot=!e||!e.level?'#94a3b8':e.level===1?'#d97706':e.level<4?'#3b82f6':'#16a34a';return '<g data-living="'+esc(p.path)+'" tabindex="0" role="button" aria-label="'+esc(n.name)+'" style="cursor:pointer"><rect x="'+p.x+'" y="'+p.y+'" width="224" height="66" rx="11" fill="white" stroke="'+c+'" stroke-width="'+(selected===n.id?3:1.3)+'"/><circle cx="'+(p.x+13)+'" cy="'+(p.y+17)+'" r="4" fill="'+(leaf?dot:c)+'"/><text x="'+(p.x+24)+'" y="'+(p.y+21)+'" font-size="12" font-weight="600" fill="#253047">'+esc(n.name.length>29?n.name.slice(0,28)+'…':n.name)+'</text><text x="'+(p.x+12)+'" y="'+(p.y+42)+'" font-size="10" fill="#64748b">'+esc(leaf?(e?'L'+e.level+' · '+e.assessor:'Not assessed')+' · '+data.sources.filter(v=>v.concept===n.id).length+' refs'+(data.radar_status?.[n.id]==='gap'?' · Radar gap':''):livingLabel(n))+'</text><rect x="'+(p.x+12)+'" y="'+(p.y+52)+'" width="200" height="4" rx="2" fill="#e2e8f0"/><rect x="'+(p.x+12)+'" y="'+(p.y+52)+'" width="'+(s.score*2)+'" height="4" rx="2" fill="'+c+'"/><title>'+esc(n.name)+'</title></g>'}).join('');
 g.innerHTML=lines+cards;
 }
 let z=1,tx=0,ty=0,drag=null;
 function paint(){g.setAttribute('transform','translate('+tx+','+ty+') scale('+z+')')}
 function fit(){z=Math.min(1,svg.clientWidth/W,svg.clientHeight/H);tx=(svg.clientWidth-W*z)/2;ty=(svg.clientHeight-H*z)/2;paint()}
 function zoom(f,x=svg.clientWidth/2,y=svg.clientHeight/2){let nz=Math.max(.04,Math.min(3,z*f));tx=x-(x-tx)*nz/z;ty=y-(y-ty)*nz/z;z=nz;paint()}
 function activate(el){let p=points.find(p=>p.path===el.dataset.living);if(!p)return;if(p.n.kind==='concept'){choose(p.n.id)}else{livingFocus=p.n.id;tree()}}
 svg.onclick=e=>{let el=e.target.closest('[data-living]');if(el)activate(el)};
 svg.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){let el=e.target.closest('[data-living]');if(el){e.preventDefault();activate(el)}}};
 svg.addEventListener('wheel',e=>{e.preventDefault();let r=svg.getBoundingClientRect();zoom(e.deltaY<0?1.15:.87,e.clientX-r.left,e.clientY-r.top)},{passive:false});
 svg.onpointerdown=e=>{if(e.target.closest('[data-living]'))return;drag={x:e.clientX,y:e.clientY};svg.setPointerCapture(e.pointerId)};
 svg.onpointermove=e=>{if(!drag)return;tx+=e.clientX-drag.x;ty+=e.clientY-drag.y;drag={x:e.clientX,y:e.clientY};paint()};
 svg.onpointerup=svg.onpointercancel=()=>drag=null;
 $('livingMinus').onclick=()=>zoom(.8);$('livingPlus').onclick=()=>zoom(1.25);$('livingFit').onclick=fit;fit();
};
renderDetail=function(){
 livingOldDetail();const n=node(selected);if(edge||!n||n.kind!=='concept')return;
 const e=latestEvidence(n.id),section=document.createElement('section');
 section.style.cssText='border-top:1px solid #dbe2eb;margin-top:16px;padding-top:16px';
 section.innerHTML='<h3>Concept mastery</h3>'+(data.radar_status?.[n.id]==='gap'?'<p style="color:#b45309">Radar flagged a recognition gap. Review and retest.</p>':'')+'<p class="muted">'+esc(e?'L'+e.level+' · '+(e.assessor==='codex'?'AI reviewed':'Self-reported; awaiting review'):'Not assessed')+'</p>'+
 (e?.feedback?'<p>'+esc(e.feedback)+'</p>':'')+
 '<p>Explain the mechanism in your own words, give a practical example, and identify a limitation. Include test results if claiming advanced mastery.</p><textarea id="livingAnswer" rows="5" style="width:100%;box-sizing:border-box" placeholder="Your evidence or answer"></textarea><label>Self-assessed level <select id="livingLevel"><option value="0">L0 · Insufficient</option><option value="1">L1 · Recognize</option><option value="2">L2 · Explain</option><option value="3">L3 · Apply</option><option value="4">L4 · Evaluate</option><option value="5">L5 · Create</option></select></label><button id="livingSave">Save evidence</button><p class="muted">Ask Codex to review pending concept assessments. No external model API required.</p><details><summary>Evidence history</summary>'+ (data.concept_evidence||[]).filter(x=>x.concept===n.id).map(x=>'<p>'+esc('L'+x.level+' · '+x.assessor+' · '+x.created)+'</p><p>'+esc(x.response)+'</p><p>'+esc(x.feedback)+'</p>').join('')+'</details>';
 $('detail').append(section);
 $('livingSave').onclick=async()=>{const response=$('livingAnswer').value.trim();if(!response){notify('Enter your evidence first.');return}try{const r=await fetch('/api/concept-assess',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({concept:n.id,level:+$('livingLevel').value,response})});const j=await r.json();if(!r.ok)throw Error(j.error);await refresh();notify('Evidence saved. Ready for Codex review.')}catch(err){notify(err.message)}};
};
