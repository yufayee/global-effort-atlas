import {escapeHTML as e, searchMatch, paperReviewLevel, csv} from './core.js?v=20261208-library-1';

const groups = [
  [
    "evidence",
    "已有研究进展",
    "已归纳证据，核查层级见文献详情。"
  ],
  [
    "questions",
    "待探索问题",
    "当前阅读留下的问题，领域覆盖仍待检索。"
  ],
  [
    "reflections",
    "理论思考与研究启发",
    "用于形成研究问题的工作笔记。"
  ],
  [
    "ideas",
    "候选研究构想",
    "讨论稿，可修改构念、样本与方法。"
  ],
  [
    "history",
    "问题演变",
    "按时间记录提问如何变化。"
  ]
];
const columns = [
  [
    "label",
    "文献与核查进度"
  ],
  [
    "question",
    "研究问题"
  ],
  [
    "constructs",
    "核心构念"
  ],
  [
    "method",
    "方法与测量"
  ],
  [
    "findings",
    "主要发现"
  ],
  [
    "boundary",
    "证据边界"
  ],
  [
    "implication",
    "研究启发"
  ]
];

function paperLabel(p){
  const first=p.authors?.[0]?.family;
  return first ? `${first}${p.authors.length>1?' 等':''} (${p.year??'年份待核'})` : p.title;
}

function topicRows(data,topic,q=''){
  if(!topic)return [];
  const papers=data.papers.filter(p=>p.topics?.includes(topic.id));
  const order=Object.keys(topic.paperRoles??{});
  papers.sort((a,b)=>{
    const priority=id=>order.includes(id)?order.indexOf(id):order.length;
    return priority(a.id)-priority(b.id)||(b.year??0)-(a.year??0);
  });
  return papers.map(p=>{
    const level=paperReviewLevel(p);
    const review={'full-text':'全文已核读',abstract:'摘要已核查',metadata:'仅核验题录',pending:'题录待核'}[level];
    const checked=level==='abstract'||level==='full-text';
    const constructs=data.concepts.filter(c=>p.conceptIds?.includes(c.id)).map(c=>c.nameZh);
    return {
      id:p.id,label:paperLabel(p),title:p.title,review,
      question:p.researchQuestion??'待从摘要或全文提取',
      constructs:constructs.join('、')||'概念标引待补',
      method:[p.method,p.population,p.outcomes].filter(Boolean).join(' · ')||'方法与测量待核查',
      findings:checked?(p.findingSummary??'待整理发现'):'待核查，暂不归纳发现',
      boundary:[
        data.researchWorkbench?.schoolEvidenceContext?.[topic.id]?.[p.id],
        p.limitations??(checked?'摘要层笔记，推广范围待全文核读':'目前按题录定位，方法与结果待核查')
      ].filter(Boolean).join(' '),
      implication:data.researchWorkbench?.implications?.[topic.id]?.[p.id]??topic.paperRoles?.[p.id]??'专题阅读用途待补',
      doi:p.doi,sourceURLs:p.sourceURLs
    };
  }).filter(row=>searchMatch(row,q));
}

function researchTopic(data,id){
  return data.topics?.find(t=>t.id===id)??data.topics?.find(t=>t.id==='teacher-effort-value')??data.topics?.[0];
}

function paperLinks(data,ids){
  return ids.map(id=>data.papers.find(p=>p.id===id)).filter(Boolean).map(p=>`<a href="#papers/${e(p.id)}" title="${e(p.title)}">${e(paperLabel(p))} ↗</a>`).join('');
}

function strandSection(data,q=''){
  const strands=data.researchWorkbench?.strands??[];
  if(!strands.length)return '';
  const matches=strands.filter(s=>searchMatch({
    ...s,
    concepts:data.concepts.filter(c=>s.conceptIds.includes(c.id)).map(c=>c.nameZh),
    teams:data.teams.filter(t=>s.teamIds.includes(t.id)).map(t=>t.name),
    papers:data.papers.filter(p=>s.paperIds.includes(p.id)).map(p=>p.title)
  },q));
  return `<section class="workbench-block" aria-label="当前研究脉络">
    <div class="workbench-heading"><div><h2>当前研究脉络</h2><p>四条跨年龄、跨情境的关注线索，可交叉阅读。现有领域分类见下方。</p></div>
      <button type="button" data-workbench-export="strands">导出脉络 Markdown</button></div>
    <div class="workbench-grid">${matches.map(strand=>{
      const concepts=data.concepts.filter(c=>strand.conceptIds.includes(c.id));
      const teams=data.teams.filter(t=>strand.teamIds.includes(t.id));
      const topics=data.topics.filter(t=>strand.topicIds.includes(t.id));
      return `<article class="workbench-card">
        <h3>${e(strand.title)}</h3><p><strong>${e(strand.question)}</strong></p>
        <p>${e(strand.theory)}</p><p class="small">${e(strand.boundary)}</p>
        <div class="workbench-links"><span>概念</span>${concepts.map(c=>`<a href="#concepts/${e(c.id)}">${e(c.nameZh)}</a>`).join('')}</div>
        <div class="workbench-links"><span>文献</span>${paperLinks(data,strand.paperIds)}</div>
        <div class="workbench-links"><span>团队与合作网络</span>${teams.map(t=>`<a href="#teams/${e(t.id)}">${e(t.name)}</a>`).join('')}</div>
        <div class="workbench-links"><span>证据</span>${topics.map(t=>`<a href="#synthesis/${e(t.id)}">${e(t.nameZh)} ↗</a>`).join('')}</div>
      </article>`;
    }).join('')||'<p class="empty">没有匹配的研究脉络。</p>'}</div></section>`;
}

function evidenceComparison(data,id,q=''){
  const topic=researchTopic(data,id);
  if(!topic)return '<p class="empty">暂无可对照的专题。</p>';
  const rows=topicRows(data,topic,q);
  return `<section class="workbench-block">
    <div class="workbench-heading"><div><h2>文献证据对照</h2><p>按专题比较研究对象、情境、方法与发现。核心构念采用图谱标引，研究启发属于阅读参考。</p></div>
      <button type="button" data-workbench-export="evidence"${rows.length?'':' disabled'}>导出当前对照 CSV</button></div>
    <div class="workbench-controls">
      <label for="workbench-topic">研究专题</label>
      <select id="workbench-topic">${data.topics.map(t=>`<option value="${e(t.id)}"${t.id===topic.id?' selected':''}>${e(t.nameZh)}</option>`).join('')}</select>
      <a href="#papers?topic=${e(topic.id)}">在文献库筛选此专题 ↗</a>
    </div>
    <div class="workbench-intro"><h3>${e(topic.nameZh)}</h3><p>${e(topic.question)}</p><p class="small">${e(topic.boundary)}${topic.id==='teacher-effort-value'?' 日常课堂线索的直接证据另见 <a href="#papers/400a335d-9621-81d1-83b8-dd9cc81d781f">Kroeper 等（2022）</a>，其结论限于大学生对教师信念的感知。':''}</p></div>
    ${rows.length?`<div class="comparison-scroll workbench-table" tabindex="0" aria-label="文献证据对照表，可横向滚动"><table class="comparison-table">
      <caption>${rows.length} 条文献 · 题录级记录的发现待核查</caption>
      <thead><tr>${columns.map(([,label])=>`<th scope="col">${label}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(row=>`<tr><th scope="row"><a href="#papers/${e(row.id)}">${e(row.label)} ↗</a><span>${e(row.title)}</span><small>${e(row.review)}</small></th>
        ${columns.slice(1).map(([key])=>`<td>${e(row[key])}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`:'<p class="empty">没有匹配的文献。试试作者、构念或 DOI。</p>'}
  </section>`;
}

function myResearch(data,q=''){
  const wb=data.researchWorkbench;
  if(!wb?.research)return '<p class="empty">暂无研究专题。</p>';
  const r=wb.research;
  return `<section class="workbench-block">
    <div class="workbench-heading"><div><h2>我的研究</h2><p>持续更新的博士研究专题 · ${e(wb.updatedAt)}</p></div>
      <button type="button" data-workbench-export="research">导出研究专题 Markdown</button></div>
    <div class="workbench-intro"><h3>${e(r.title)}</h3><p>${e(r.interest)}</p><p><strong>${e(r.question)}</strong></p>
      <a href="#synthesis/teacher-effort-value">对照教师努力价值信息的相关证据 ↗</a></div>
    <section class="workbench-position"><h3>当前研究定位</h3>
      <ol>${r.stages.map(s=>`<li><strong>${e(s.label)}</strong><span>${e(s.detail)}</span></li>`).join('')}</ol>
      <p class="small">三个方面构成当前的提问框架。心理体验和行为选择具有同等研究地位，是否关联以及关系方向均待探索。</p>
    </section>
    <div class="workbench-grid">${groups.map(([key,title,description])=>{
      const items=r[key].filter(item=>searchMatch({...item,papers:data.papers.filter(p=>item.paperIds.includes(p.id)).map(p=>p.title)},q));
      if(q&&!items.length)return '';
      return `<section class="workbench-card ${key==='ideas'?'workbench-draft':''}"><h3>${title}</h3><p class="small">${description}</p>
        ${items.map(item=>`<article class="workbench-note"><h4>${item.date?`<time datetime="${e(item.date)}">${e(item.date)}</time> · `:''}${e(item.title)}</h4>
          <p>${e(item.note)}</p>${item.paperIds.length?`<div class="workbench-links"><span>${key==='evidence'?'证据':'参考线索'}</span>${paperLinks(data,item.paperIds)}</div>`:''}</article>`).join('')}
      </section>`;
    }).join('')||'<p class="empty">没有匹配的研究笔记。</p>'}</div></section>`;
}

function workbenchExport(data,kind,id,q=''){
  const wb=data.researchWorkbench;
  if(!wb)return null;
  if(kind==='evidence'){
    const topic=researchTopic(data,id);
    const rows=topicRows(data,topic,q);
    if(!rows.length)return null;
    return {name:`effort-evidence-${topic.id}.csv`,type:'text/csv;charset=utf-8',content:csv([
      ['研究专题',...columns.map(([,label])=>label),'英文题名','核查进度','DOI','来源'],
      ...rows.map(row=>[topic.nameZh,...columns.map(([key])=>row[key]),row.title,row.review,row.doi,row.sourceURLs.join(' | ')])
    ])};
  }
  const refs=ids=>ids.map(id=>{
    const p=data.papers.find(p=>p.id===id);
    return p?'- '+(p.apa?.text??p.citation):'';
  }).filter(Boolean);
  if(kind==='strands'){
    return {name:'effort-research-strands.md',type:'text/markdown;charset=utf-8',content:[
      '# 当前研究脉络','',...wb.strands.flatMap(s=>[
        `## ${s.title}`,'',s.question,'',s.theory,'',s.boundary,'',
        '概念：'+data.concepts.filter(c=>s.conceptIds.includes(c.id)).map(c=>c.nameZh).join('、'),
        '团队：'+data.teams.filter(t=>s.teamIds.includes(t.id)).map(t=>t.name).join('、'),
        '专题：'+data.topics.filter(t=>s.topicIds.includes(t.id)).map(t=>t.nameZh).join('、'),
        '',...refs(s.paperIds),''])
    ].join('\n')};
  }
  if(kind==='research'){
    const r=wb.research;
    return {name:'effort-my-research.md',type:'text/markdown;charset=utf-8',content:[
      '# '+r.title,'','更新：'+wb.updatedAt,'',r.interest,'','核心问题：'+r.question,'',
      '## 当前研究定位','',...r.stages.map(s=>'- '+s.label+'：'+s.detail),'','心理体验与行为选择具有同等研究地位，二者的关系待探索。','',
      ...groups.flatMap(([key,title])=>['## '+title,'',...r[key].flatMap(item=>[
        '### '+(item.date?item.date+' · ':'')+item.title,'',item.note,'',...refs(item.paperIds),''
      ])])
    ].join('\n')};
  }
  return null;
}

function validateWorkbench(data){
  const wb=data.researchWorkbench;
  if(!wb)return [];
  const errors=[];
  const refs=(ids,items,label)=>{
    for(const id of ids??[])if(!items.some(item=>item.id===id))errors.push(label+' → '+id);
  };
  const strandIds=new Set();
  for(const strand of wb.strands){
    if(!strand.id||strandIds.has(strand.id))errors.push('Invalid or duplicate strand ID: '+strand.id);
    strandIds.add(strand.id);
    refs(strand.conceptIds,data.concepts,strand.id);
    refs(strand.paperIds,data.papers,strand.id);
    refs(strand.teamIds,data.teams,strand.id);
    refs(strand.topicIds,data.topics,strand.id);
  }
  for(const stage of wb.research.stages)refs([stage.strandId],wb.strands,stage.label);
  for(const [key] of groups){
    const ids=new Set();
    for(const item of wb.research[key]){
      if(!item.id||ids.has(item.id))errors.push('Invalid or duplicate research note ID: '+item.id);
      ids.add(item.id);
      refs(item.paperIds,data.papers,item.id);
      if(key==='evidence'&&(!item.paperIds.length||item.paperIds.some(id=>{
        const p=data.papers.find(p=>p.id===id);
        return !p||!['abstract','full-text'].includes(paperReviewLevel(p));
      })))errors.push('Research evidence awaits review: '+item.id);
    }
  }
  for(const [topic,records] of [...Object.entries(wb.implications??{}),...Object.entries(wb.schoolEvidenceContext??{})]){
    refs([topic],data.topics,'Implication topic');
    refs(Object.keys(records),data.papers.filter(p=>p.topics?.includes(topic)),topic);
  }
  return errors;
}

export {validateWorkbench, strandSection, evidenceComparison, myResearch, topicRows, workbenchExport};
