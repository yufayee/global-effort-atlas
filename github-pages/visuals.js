import {escapeHTML as e} from './core.js';
import {relationTypes} from './model.js';
const svgNS='http://www.w3.org/2000/svg';
export function zoomable(svg,group){let z=1,x=0,y=0,drag=null,moved=false;const apply=()=>group.setAttribute('transform',`translate(${x},${y}) scale(${z})`);const zoom=f=>{const nz=Math.max(.65,Math.min(6,z*f));x=500-(500-x)*nz/z;y=250-(250-y)*nz/z;z=nz;apply();};svg.addEventListener('wheel',ev=>{ev.preventDefault();zoom(ev.deltaY<0?1.12:.89);},{passive:false});svg.addEventListener('pointerdown',ev=>{if(ev.target.closest('[data-id],[data-edge]'))return;drag={x:ev.clientX,y:ev.clientY,ox:x,oy:y};moved=false;svg.setPointerCapture(ev.pointerId);});svg.addEventListener('pointermove',ev=>{if(!drag)return;const ratio=1000/svg.getBoundingClientRect().width;x=drag.ox+(ev.clientX-drag.x)*ratio;y=drag.oy+(ev.clientY-drag.y)*ratio;moved=true;apply();});svg.addEventListener('pointerup',()=>drag=null);svg.addEventListener('pointercancel',()=>drag=null);return {zoom,reset:()=>{x=y=0;z=1;apply();},get scale(){return z;}};}
const project=([lon,lat])=>[(lon+180)/360*1000,(85-lat)/170*480];
export function drawMap(container,world,organizations,people,onOrg){
const path=coords=>coords.map((ring)=>ring.map((c,i)=>{const [x,y]=project(c);return (i?'L':'M')+x.toFixed(2)+','+y.toFixed(2);}).join('')+'Z').join('');
const grid=[-120,-60,0,60,120].map(lon=>{const [x]=project([lon,0]);return `<path class="graticule" d="M${x},0V480"/>`;}).join('')+[-60,-30,0,30,60].map(lat=>{const [,y]=project([0,lat]);return `<path class="graticule" d="M0,${y}H1000"/>`;}).join('');
const land=world.features.filter(f=>f.properties.ADMIN!=='Antarctica').map(f=>`<path class="land" d="${f.geometry.type==='Polygon'?path(f.geometry.coordinates):f.geometry.coordinates.map(path).join('')}"/>`).join('');
const relevant=organizations.filter(o=>people.some(p=>p.organizationId===o.id));
const active=relevant.filter(o=>Array.isArray(o.location?.coordinates)&&o.location.coordinates.every(Number.isFinite));
const occupied=[];
const marks=active.map(o=>{
 const [x,y]=project(o.location.coordinates), members=people.filter(p=>p.organizationId===o.id);
 const pending=members.every(p=>p.affiliationReview?.status==='recheck-pending');
 const label=o.id==='ecnu'?'上海 · 华东师大':o.city;
 const width=Math.max(54,[...label].reduce((n,c)=>n+(c.charCodeAt(0)>255?10:5.8),0));
 let lx=x+12,ly=y-12;
 const candidates=[[12,-12],[12,20],[-width-12,-12],[-width-12,20],[12,-32],[12,40],[-width-12,-32],[-width-12,40]];
 for(const [dx,dy] of candidates){const tx=Math.max(8,Math.min(990-width,x+dx)),ty=Math.max(18,Math.min(465,y+dy));
 if(!occupied.some(b=>tx<b.x+b.w+6&&tx+width+6>b.x&&ty-12<b.y+5&&ty+5>b.y-12)){lx=tx;ly=ty;break;}}
 occupied.push({x:lx,y:ly,w:width});
 return `<g class="marker ${pending?'location-pending':''}" role="button" tabindex="0" data-id="${e(o.id)}" aria-label="${e(o.name)}：${e(members.map(p=>p.nameZh||p.nameEn).join(' / '))}"><title>${e(o.name)} · ${e(o.city)}（城市级${pending?'；机构归属待复核':''}）</title><path class="marker-leader" d="M${x},${y}L${lx},${ly-4}"/><circle class="marker-halo" cx="${x}" cy="${y}" r="11"/><circle cx="${x}" cy="${y}" r="5"/><text x="${lx}" y="${ly}">${e(label)}</text></g>`;
}).join('');
container.innerHTML=`<svg viewBox="0 0 1000 480" aria-label="全球研究地图，可拖动和缩放"><g id="map-layer">${grid}${land}<text x="220" y="275" class="map-label">PACIFIC OCEAN</text><text x="430" y="265" class="map-label">ATLANTIC OCEAN</text><text x="710" y="340" class="map-label">INDIAN OCEAN</text>${marks}</g></svg><div class="map-directory"><div class="map-directory-heading">当前筛选 · ${relevant.length} 个机构 / ${active.length} 个地图位置 <span>城市级定位 · 空心点表示归属待复核</span></div><div class="map-directory-items">${relevant.map(o=>`<button data-id="${e(o.id)}">${e(o.name)}${active.includes(o)?'':' · 位置待核'}</button>`).join('')}</div></div>`;

const svg=container.querySelector('svg');const ctl=zoomable(svg,svg.querySelector('g'));container.querySelectorAll('[data-id]').forEach(el=>{el.onclick=()=>onOrg(el.dataset.id);el.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();onOrg(el.dataset.id);}};});return ctl;
}
export function drawNetwork(container,data,people,kind,onNode,onEdge){
 const candidates=[...people.map(p=>({...p,nodeType:'researcher'})),...data.themes.map(t=>({...t,nodeType:'theme',isTheme:true})),...(data.teams??[]).map(t=>({...t,nameEn:t.name,nodeType:'team'})),...(data.concepts??[]).map(c=>({...c,nodeType:'concept'}))];
 const allowed=new Set(candidates.map(n=>n.id)),edges=data.relations.filter(r=>allowed.has(r.from)&&allowed.has(r.to)&&(kind==='all'||r.kind===kind));
 const used=new Set(edges.flatMap(r=>[r.from,r.to]));const nodes=[];
 for(const [type,y,columns] of [['researcher',60,5],['theme',330,6],['team',430,4],['concept',620,4]]){const group=candidates.filter(n=>n.nodeType===type&&(used.has(n.id)||(kind==='all'&&['researcher','theme'].includes(type))));group.forEach((n,i)=>nodes.push({...n,x:100+(i%columns)*(800/Math.max(1,columns-1)),y:y+Math.floor(i/columns)*75}));}
 container.innerHTML=`<svg viewBox="0 0 1000 680" aria-label="研究关系网络：节点与连线支持键盘操作"><g>${edges.map(r=>{const a=nodes.find(n=>n.id===r.from),b=nodes.find(n=>n.id===r.to);return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="network-edge ${r.kind}" data-edge="${r.id}" role="button" tabindex="0" aria-label="${e(relationTypes[r.kind])}：${e(a.nameEn)}与${e(b.nameEn)}"><title>${e(relationTypes[r.kind])} · 点击查看证据</title></line>`;}).join('')}${nodes.map(n=>{const label=n.isTheme||n.nodeType==='concept'?n.nameZh:n.nameEn;return `<g transform="translate(${n.x},${n.y})" class="network-node ${n.isTheme?'theme':''}" data-id="${n.id}" role="button" tabindex="0" aria-label="${e(n.nameEn)}"><title>${e(label)}</title>${n.nodeType==='team'?'<rect x="-7" y="-7" width="14" height="14" fill="#458179"/>':n.nodeType==='concept'?'<path d="M0,-10L10,0L0,10L-10,0Z" fill="#ac7848"/>':`<circle r="${n.isTheme?11:7}"/>`}<text text-anchor="middle" y="27">${e(label.length>26?label.slice(0,24)+'…':label)}</text></g>`;}).join('')}</g></svg>`;
 const svg=container.querySelector('svg');let selected=null;
 const highlight=id=>{const related=new Set([id,...edges.filter(r=>r.from===id||r.to===id).flatMap(r=>[r.from,r.to])]);svg.querySelectorAll('[data-id]').forEach(n=>{n.classList.toggle('dimmed',!!id&&!related.has(n.dataset.id));n.classList.toggle('highlight',n.dataset.id===id);n.setAttribute('aria-pressed',String(n.dataset.id===selected));});svg.querySelectorAll('[data-edge]').forEach(n=>{const r=edges.find(r=>r.id===n.dataset.edge),active=r.from===id||r.to===id;n.classList.toggle('dimmed',!!id&&!active);n.classList.toggle('highlight',!!id&&active);});};
 svg.querySelectorAll('[data-id]').forEach(n=>{const choose=()=>{selected=n.dataset.id;highlight(selected);onNode(selected);};n.onclick=choose;n.onpointerenter=()=>highlight(n.dataset.id);n.onpointerleave=()=>highlight(selected);n.onfocus=()=>highlight(n.dataset.id);n.onblur=()=>highlight(selected);n.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();choose();}};});svg.querySelectorAll('[data-edge]').forEach(n=>{n.onclick=()=>onEdge(n.dataset.edge);n.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();onEdge(n.dataset.edge);}};});const ctl=zoomable(svg,svg.querySelector('g'));return {...ctl,reset:()=>{selected=null;highlight(null);ctl.reset();}};
}
