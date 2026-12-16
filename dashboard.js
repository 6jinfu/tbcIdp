(() => {
  'use strict';
  const {analyze,templates,periods,people,rate,unique,methodNames,types}=window.IDP_ANALYSIS;
  const defaults=source=>({source,period:source==='演示数据'?Object.keys(periods)[0]:'全部时间',org:[],template:'全部模板',basis:'计划起止日期'});
  const f=defaults('演示数据');
  let draft={...f};
  const periodName=()=>f.period.replace(/^\d{4} 年/,'');
  const noDueTasks=()=>periodName()+'没有任务到期';
  const esc=s=>String(s??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const sorted=(rows,key)=>unique(rows.map(r=>r[key])).map(label=>[label,rows.filter(r=>r[key]===label)]).sort((a,b)=>b[1].length-a[1].length);
  const statusNames=[...methodNames,'未设置任务'];
  const btn=(action,text,cls='')=>`<button class="${cls}" data-db="${action}">${text}</button>`;
  let page='计划概览', model, evidence=[], chapters=[];
  const icon = key => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${{
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    report:'M3 4h18v13H3zM12 17v4m-4 0h8M7 13v-2m5 2V7m5 6V9',
    users:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 4a4 4 0 0 1 0 7m1 4q5 0 5 6',
    doc:'M6 3h12v18H6zM9 8h6m-6 4h6m-6 4h3',
    pie:'M10 3a9 9 0 1 0 11 11H10zM14 2v8h8a9 9 0 0 0-8-8',
    check:'M21 12a9 9 0 1 1-9-9q3 0 5 1M8 11l4 4 9-10',
    chat:'M3 4h18v13H9l-5 4v-4H3zM8 9h8m-8 4h4',
    cal:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18',
    dept:'M9 2h6v6H9zM2 16h6v6H2zm14 0h6v6h-6zM12 8v4m-7 4v-4h14v4'
  }[key]}"/></svg>`;
  const chevron='<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 3l5 5-5 5"/></svg>';
  const dot=i=>`<i class="da-dot c${i}"></i>`;
  const percent=(a,b)=>b?100*a/b:0;
  function select(key,name,list){
    return `<label>${name}：<select class="da-field" data-filter="${key}" aria-label="${name}">${list.map(x=>`<option ${draft[key]===x?'selected':''}>${esc(x)}</option>`).join('')}</select></label>`;
  }
  function table(headers,rows){
    return `<table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  function ref(title,rows,kind){
    return 'list-'+(evidence.push({title,rows,kind})-1);
  }
  const link=(title,rows,kind,label=rows.length,cls='da-link')=>rows.length?btn(ref(title,rows,kind),label,cls):label;
  const planCols=['工号','部门','计划编号','计划模板'];
  const planCells=p=>[p.person,p.dept,p.id,p.template];
  function records(rows,kind){
    if(!model.demo) return [['计划名称','学员','工号','部门','创建日期','开始日期','截止日期','当前状态'],rows.map(p=>[p.name,p.learner,p.person,p.dept,p.created,p.start,p.end,p.status])];
    if(kind==='follow') return [['工号','部门','发展方向','计划编号','到期任务数','已完成','已提交 / 应提交','已反馈 / 已提交'],rows.map(r=>[r.person,r.dept,r.skill,r.plans.join('、'),r.tasks.length,r.completed,r.review,r.feedback])];
    if(kind==='plan') return [[...planCols,'计划起止时间','发展方向'],rows.map(p=>[...planCells(p),p.start+' 至 '+p.end,p.goals.join('、')||'—'])];
    if(kind==='task') return [[...planCols,'任务编号','发展方向','培养方式','截止日','完成日'],rows.map(t=>[...planCells(t),t.taskId,t.skill||'—',types[t.type],t.due,t.done||'—'])];
    return [[...planCols,'阶段编号','到期日','已完成 / 总任务数','完成情况','回顾提交日期','导师反馈'],rows.map(s=>[...planCells(s),s.stageId,s.due,s.total?s.finished+' / '+s.total:'—',statusNames[s.state],s.hasReview?s.review||'未提交':'不适用',s.review?s.reply||'待反馈':'—'])];
  }
  function tabs(){
    const items=model.demo?['计划概览','任务进展',...(model.directions.length?['发展方向']:[]),...(model.stages.some(s=>s.hasReview)?['回顾与辅导']:[]),'部门对比']:['计划概览','部门对比'];
    if(!items.includes(page)) page=items[0];
    return `<nav>${items.map(t=>btn('page-'+t,t,t===page?'on':'')).join('')}${btn('rules','统计说明','da-right')}</nav>`;
  }
  function header(){
    const demo=draft.source==='演示数据';
    const department=draft.org.length>1?draft.org.length+' 个部门':draft.org[0]||'全部部门';
    return `<header class="da-query">
      ${select('source','数据来源',['演示数据','计划记录'])}
      ${select('period','统计周期',[...(demo?[]:['全部时间']),...Object.keys(periods)])}
      <div>部门：<button class="da-field" data-db="departments" aria-label="部门" title="${esc(draft.org.join('、')||department)}">${esc(department)}</button></div>
      ${demo?select('template','计划模板',['全部模板',...templates]):draft.period==='全部时间'?'':select('basis','筛选依据',['计划起止日期','创建日期','截止日期'])}
      <div class="da-query-actions">${btn('query','查 询','da-go')}${btn('reset','重 置')}</div>
    </header>`;
  }
  function applyFilters(){
    Object.assign(f,draft);
    focusSkill='';
    refresh();
  }
  function trend(){
    const {start,end,done}=model;
    const periodsList=Object.keys(periods);
    const index=periodsList.indexOf(f.period);
    const prior=index>=0&&index<2?analyze({...f,period:periodsList[index+1]}):null;
    const steps=index===3?18:13;
    const time=day=>Date.parse(day)/86400000;
    function series(m){
      const values=Array(steps).fill(0);
      const length=time(m.end)-time(m.start)+1;
      for(const t of m.done) values[Math.floor((time(t.done)-time(m.start))*steps/length)]++;
      return values;
    }
    const current=series(model), previous=prior?series(prior):[];
    const limit=Math.max(3,Math.ceil(Math.max(...current,...previous)/15)*15);
    const x=i=>i*600/(steps-1), y=n=>153-147*n/limit;
    function path(data){
      return data.map((v,i)=>{
        if(!i) return 'M0 '+y(v);
        const mid=(x(i)+x(i-1))/2;
        return 'C'+mid+' '+y(data[i-1])+' '+mid+' '+y(v)+' '+x(i)+' '+y(v);
      }).join(' ');
    }
    const dates=Array.from({length:steps},(_,i)=>{
      const d=new Date((time(start)+Math.ceil(i*(time(end)-time(start)+1)/steps))*86400000);
      return (d.getUTCMonth()+1)+'/'+d.getUTCDate();
    });
    const svg=`<svg viewBox="-42 -6 656 194" role="img" aria-label="分时段任务完成量">
      <defs><linearGradient id="wave" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#65f0de" stop-opacity=".44"/><stop offset="1" stop-color="#65f0de" stop-opacity=".01"/></linearGradient></defs>
      ${[6,55,104,153].map((h,i)=>`<text x="-12" y="${h+5}" text-anchor="end" font-size="14" fill="#ccdfff">${limit*(3-i)/3}</text><path d="M0 ${h}h600" stroke="#dbe8ff" stroke-opacity=".19" stroke-dasharray="3 5"/>`).join('')}
      ${previous.length?`<path d="${path(previous)}" stroke="#a3bcee" stroke-width="2" fill="none" stroke-dasharray="6 5"/>`:''}
      <path d="${path(current)} L600 153 H0 Z" fill="url(#wave)"/><path d="${path(current)}" fill="none" stroke="#73f4db" stroke-width="3.5"/>
      ${current.map((v,i)=>`<g><title>${dates[i]} 起 · ${periodName()} ${v} 项${prior?' · 上季度同期 '+previous[i]+' 项':''}</title>
        <circle cx="${x(i)}" cy="${y(v)}" r="3.4" fill="#73f4db" stroke="#153f84" stroke-width="1.4"/>
        ${i%3===0||i===steps-1?`<text x="${x(i)}" y="180" fill="#d3e4ff" text-anchor="${i===0?'start':i===steps-1?'end':'middle'}" font-size="14">${dates[i]}</text>`:''}
        <rect x="${x(i)-15}" y="0" width="30" height="155" fill="transparent"/></g>`).join('')}</svg>`;
    const diff=prior?done.length-prior.done.length:0;
    const compare=prior?`<span>${diff===0?'与上季度持平':'比上季度'+(diff>0?'增加 ':'减少 ')+Math.abs(diff)+' 项'}</span>`:'';
    return `<div class="da-hero"><div class="da-main"><h2>${periodName()}完成的任务</h2><div class="da-number"><strong>${done.length.toLocaleString()}</strong> 项 ${compare}</div>
      <div class="da-facts"><div>参与学员<b>${people(model.rows)} 人</b></div><div>发展计划<b>${model.rows.length} 份</b></div><div>${periodName()}到期的任务<b>${model.due.length.toLocaleString()} 项</b></div></div></div>
      <div class="da-wave"><div>完成趋势（项）<span>${periodName()}</span>${prior?'<span>上季度</span>':''}</div>${svg}</div></div>`;
  }
  function overview(){
    const {groups,eligible,stages}=model;
    const left=groups[1].length+groups[2].length;
    return `${headline()}${focusPanel()}<div class="da-lead"><section class="da-main-chart"><div class="da-flex"><h2>${left?left+' 个阶段到期后仍有任务未完成':'所有到期阶段的任务都已完成'}</h2>${btn('page-任务进展','查看任务进展'+chevron,'da-more')}</div>
      <p>${periodName()}有 ${stages.length} 个阶段到期，${groups[3].length?'其中 '+link('未设置任务的阶段',groups[3],'stage',groups[3].length+' 个未设置任务')+'，不计入完成率。':'每个阶段都安排了任务。'}</p>
      <div class="da-band">${groups.slice(0,3).map((g,i)=>`<button class="c${i}" data-db="${ref(methodNames[i],g)}" style="flex:${g.length}" title="${methodNames[i]} · ${g.length} 个"></button>`).join('')}</div>
      <div class="da-split">${methodNames.map((name,i)=>btn(ref(name,groups[i]),`<span>${dot(i)}${name}</span><strong>${groups[i].length}</strong><em>${rate(groups[i].length,eligible.length)}</em>`)).join('')}</div>
      </section>${issues()}</div>
      ${comparison()}`;
  }
  function issues(){
    const {groups,pending,stages}=model;
    const list=[['任务均未完成',groups[2],'个阶段','cal'],['只完成部分任务',groups[1],'个阶段','pie']];
    if(stages.some(s=>s.hasReview)) list.push(['回顾待导师反馈',pending,'份回顾','chat']);
    else list.push(['阶段未设置任务',groups[3],'个阶段','doc']);
    return `<section class="da-issues"><h2>优先跟进</h2>${list.map(([title,rows,unit,sym],i)=>{
      const [dept,part]=sorted(rows,'dept')[0]||[];
      const sub=part?`${esc(dept)} · ${part.length} ${unit}`:'';
      return btn(ref(title,rows),`<span class="da-symbol s${i}">${icon(sym)}</span><span>${title}<span>${sub}</span></span><b>${rows.length}</b>${chevron}`,'da-issue');
    }).join('')}</section>`;
  }
  let focusSkill='';
  function headline(){
    const {rows,done,groups,eligible,reviews,pending}=model;
    const items=[
      ['参与学员',people(rows),'人',rows.length+' 份发展计划',ref('计划明细',rows,'plan')],
      [periodName()+'完成的任务',done.length,'项',people(done)+' 人至少完成一项',ref(periodName()+'完成的任务',done,'task')],
      ['已完成所有任务的阶段',groups[0].length,'个阶段','阶段完成率 '+rate(groups[0].length,eligible.length),ref('已完成所有任务的阶段',groups[0])]
    ];
    if(model.stages.some(s=>s.hasReview)){
      const replied=reviews.filter(s=>s.reply);
      items.push(['已收到导师反馈的回顾',replied.length,'份',pending.length+' 份待导师反馈',ref('已收到导师反馈的回顾',replied)]);
    }
    return `<section class="da-highlights">${items.map(([name,value,unit,note,key])=>btn(key,`<span>${name}${chevron}</span><strong>${value.toLocaleString()}<em>${unit}</em></strong><span>${note}</span>`)).join('')}</section>`;
  }
  function flowChart(parts,total){
    const colors=['#3067ec','#139c89','#ec9132','#8497b9'];
    let y=36;
    const ribbons=parts.map(([,rows],i)=>{
      const h=144*rows.length/total;
      const start=y;
      y+=h;
      const dest=27+54*i-h*.17;
      const width=h*.34;
      return h?`<path fill="url(#ribbon${i})" d="M0 ${start} C120 ${start} 120 ${dest} 240 ${dest} v${width} C120 ${dest+width} 120 ${start+h} 0 ${start+h}Z"/>
        <rect x="0" y="${start}" width="6" height="${h}" fill="${colors[i]}"/><rect x="235" y="${dest}" width="5" height="${width}" fill="${colors[i]}"/>`:'';
    });
    return `<svg class="da-flow" viewBox="0 0 240 216" preserveAspectRatio="none" aria-hidden="true"><defs>${colors.map((c,i)=>`<linearGradient id="ribbon${i}"><stop stop-color="${c}" stop-opacity=".65"/><stop offset="1" stop-color="${c}" stop-opacity=".18"/></linearGradient>`).join('')}</defs>${ribbons.join('')}</svg>`;
  }
  function focusPanel(){
    const {directions}=model;
    if(!directions.length) return '';
    const g=directions.find(d=>d.skill===focusSkill)||directions[0];
    const rows=window.IDP_ANALYSIS.follow(g,model.stages);
    const parts=['全部完成','部分完成','一项也没完成','没有任务到期'].map((label,i)=>[label,rows.filter(r=>r.bucket===i)]);
    const [dept,part]=sorted(parts[3][1],'dept')[0]||[];
    const n=parts[3][1].length;
    const insight=part && part.length<n?`<p>${periodName()}没有任务到期的 ${n} 人中，${part.length} 人来自${esc(dept)}。</p>`:'';
    return `<section class="da-focus">
      <div class="da-ranking"><div class="da-flex"><h2>发展方向</h2>${btn('page-发展方向','查看详情'+chevron,'da-more')}</div>
        ${directions.map((item,i)=>btn('focus-'+i,`<span>${item.skill}</span><i><b style="width:${percent(item.n,directions[0].n)}%"></b></i><span>${item.n} 人</span>${chevron}`,item===g?'chosen':'')).join('')}</div>
      <div class="da-journey">
        <div class="da-flex"><h2>${g.skill} · ${periodName()}任务进展</h2>${link(g.skill,rows,'follow','查看名单'+chevron,'da-more')}</div>
        ${insight}
        <div class="da-branches">
          ${btn(ref(g.skill,rows,'follow'),`选择人数<strong>${rows.length}</strong>`,'da-root')}
          ${flowChart(parts,rows.length)}
          <div>${parts.map(([label,group],i)=>btn(ref(g.skill+' · '+periodName()+label,group,'follow'),`<i class="outcome-${i}"></i><span>${label}</span><strong>${group.length} 人</strong>${chevron}`)).join('')}</div>
        </div>
      </div></section>`;
  }
  function orgStats(){
    return sorted(model.rows,'dept').map(([dept,plans])=>{
      const ofDept=list=>list.filter(r=>r.dept===dept);
      if(!model.demo) return {dept,plans};
      const groups=model.groups.map(ofDept), n=ofDept(model.eligible).length;
      return {dept,plans,groups,n,review:ofDept(model.reviews),pending:ofDept(model.pending)};
    });
  }
  function comparison(){
    const list=orgStats().sort((a,b)=>b.n-b.groups[0].length-(a.n-a.groups[0].length));
    const top=list[0],left=top.n-top.groups[0].length;
    return `<section class="da-compare"><div class="da-flex"><h2>各部门阶段完成情况</h2>${btn('page-部门对比','查看详情'+chevron,'da-more')}</div>
      <div class="da-insight">${esc(top.dept)}有 <b>${left}</b> 个阶段到期后仍有任务未完成</div>
      <div class="da-bars heads"><span>部门</span><span>到期阶段完成情况</span><span>完成率</span></div>
      ${list.map(g=>btn(ref(g.dept+' · 有任务的到期阶段',g.groups.slice(0,3).flat()),`<span>${esc(g.dept)}</span><span class="da-stack">${g.groups.slice(0,3).map((v,i)=>`<i class="c${i}" style="width:${percent(v.length,g.n)}%" title="${methodNames[i]} ${v.length}"></i>`).join('')}</span><b>${rate(g.groups[0].length,g.n)}</b>`,'da-bars')).join('')}</section>`;
  }
  function orgTable(){
    const reviews=model.rows.some(r=>r.coach);
    const cols=['部门','学员数','计划数',...(model.demo?['有任务的到期阶段','全部完成','部分完成','均未完成','未设任务',...(reviews?['已提交回顾','待反馈']:[])]:['草稿','已结束']),''];
    return `<section><h2>部门对比</h2>${table(cols,orgStats().map(({dept,plans,n,groups,review,pending})=>[
      esc(dept),people(plans),plans.length,...(model.demo?[n,...groups.map((g,i)=>link(dept+' · '+statusNames[i],g)),
        ...(reviews?[plans.some(r=>r.coach)?link(dept+' · 回顾',review):'—',plans.some(r=>r.coach)?link(dept+' · 待反馈',pending):'—']:[])]:
        ['草稿','已结束'].map(s=>plans.filter(p=>p.status===s).length)),link(dept,plans,'plan','查看计划')
    ]))}</section>`;
  }
  function execution(){
    const {due,done,groups}=model;
    const onTime=due.filter(t=>t.done&&t.done<=t.due);
    const late=due.filter(t=>t.done>t.due);
    const unfinished=due.filter(t=>!t.done);
    const levels=[['按期完成',onTime],['逾期完成',late],['到期未完成',unfinished]];
    return `${trend()}<div class="da-grid"><section><h2>${periodName()}到期的任务</h2>
      <div class="da-score"><strong>${rate(onTime.length,due.length)}</strong>按期完成 ${onTime.length} / ${due.length} 项</div>
      <div class="da-band">${levels.map(([,r],i)=>`<i class="c${i}" style="flex:${r.length}"></i>`).join('')}</div>
      ${levels.map(([label,r],i)=>btn(ref(label,r,'task'),dot(i)+label+'<b>'+r.length+' 项</b>'+chevron,'da-line')).join('')}</section>
      <section><h2>到期阶段完成情况</h2>${groups.map((g,i)=>btn(ref(statusNames[i],g),dot(i)+statusNames[i]+'<b>'+g.length+' 个</b>'+chevron,'da-line')).join('')}</section></div>
      <section><h2>各培养方式的任务完成情况</h2>${table(['培养方式','到期任务数','按期完成','逾期完成','到期未完成','实际完成数'],
      [...types,'合计'].map((label,i)=>[label,...[due,onTime,late,unfinished,done].map((list,j)=>link(label+' · '+['到期任务数','按期完成','逾期完成','到期未完成','实际完成数'][j],list.filter(t=>i===types.length||t.type===i),'task'))]))}</section>`;
  }
  function skillTable(){
    const picks=[...model.directions].sort((a,b)=>b.n-b.l-(a.n-a.l)).slice(0,3);
    return `<div class="da-paths">${picks.map(g=>btn(ref(g.skill+' · '+noDueTasks(),g.gap,'plan'),g.skill+'<strong>'+(g.n-g.l)+' 人</strong><span>'+noDueTasks()+'</span>')).join('')}</div><section><h2>${periodName()}各发展方向的任务进展</h2>
      ${table(['发展方向','选择人数','有任务到期（人）','至少完成一项（人）','没有任务到期（人）','已完成 / 到期总数'],model.directions.map(g=>[g.skill,
        link(g.skill,g.selected,'plan',g.n),link(g.skill,g.linked,'task',g.l),link(g.skill,g.acted,'task',g.a),
        link(g.skill+' · '+noDueTasks(),g.gap,'plan',g.n-g.l),g.acted.length+' / '+g.linked.length]))}</section>`;
  }
  function coaching(){
    const {reviews,pending,stages}=model;
    const replied=reviews.filter(s=>s.reply);
    return `<div class="da-grid"><section><h2>导师反馈情况</h2><div class="da-score"><strong>${rate(replied.length,reviews.length)}</strong>已反馈 ${replied.length} / ${reviews.length} 份</div>
      <div class="da-band"><i class="c0" style="flex:${replied.length}"></i><i class="c2" style="flex:${pending.length}"></i></div>
      ${[['已反馈',replied],['待反馈',pending]].map(([label,r],i)=>btn(ref(label,r),dot(2*i)+label+'<b>'+r.length+' 份</b>'+chevron,'da-line')).join('')}</section>
      <section><h2>各部门待反馈的回顾</h2>${sorted(stages.filter(s=>s.hasReview),'dept').map(([dept,part])=>{
        const r=part.filter(s=>s.review&&!s.reply);
        return btn(ref(dept+' · 待反馈',r),esc(dept)+'<b>'+r.length+' 份</b>'+chevron,'da-line');
      }).join('')}</section></div>
      <section><h2>各模板的回顾提交情况</h2>${table(['计划模板','应提交','已提交','未提交','已反馈','待反馈'],sorted(stages.filter(s=>s.hasReview),'template').map(([name,s])=>[name,...[s,s.filter(r=>r.review),s.filter(r=>!r.review),s.filter(r=>r.reply),s.filter(r=>r.review&&!r.reply)].map((r,i)=>link(name+' · '+['应提交','已提交','未提交','已反馈','待反馈'][i],r))]))}</section>`;
  }
  function projectOverview(){
    const {rows}=model;
    const after=rows.filter(r=>r.created>r.end);
    const byStatus=sorted(rows,'status');
    const multi=sorted(rows.filter(p=>p.person&&p.person!=='--'),'person').filter(([,list])=>list.length>1);
    const draft=rows.filter(p=>p.status==='草稿');
    return `<div class="da-grid"><section><h2>计划状态</h2>
      <div class="da-score"><strong>${rate(draft.length,rows.length)}</strong>${draft.length} 份计划仍是草稿</div>
      <div class="da-band">${byStatus.map(([,items],i)=>`<i class="c${i%4}" style="flex:${items.length}"></i>`).join('')}</div>
      ${byStatus.map(([label,part],i)=>btn(ref(label,part,'plan'),dot(i%4)+esc(label)+'<b>'+part.length+' 份</b>'+chevron,'da-line')).join('')}</section>
      <section><h2>计划检查</h2>
      ${btn(ref('有多份计划的学员',multi.flatMap(([,list])=>list),'plan'),'有多份计划的学员<b>'+multi.length+' 人</b>'+chevron,'da-line')}
      ${btn(ref('截止后才创建的计划',after,'plan'),'截止后才创建的计划<b>'+after.length+' 份</b>'+chevron,'da-line')}
      <p>计划列表不含任务和辅导记录。</p></section></div>${orgTable()}`;
  }
  function render(){
    evidence=[];
    model=analyze(f);
    const {rows,demo}=model;
    const top=header(), nav=tabs();
    const views={'计划概览':demo?overview:projectOverview,'任务进展':execution,'发展方向':skillTable,'回顾与辅导':coaching,'部门对比':orgTable};
    const bar=rows.length?btn(ref('计划明细',rows,'plan'),demo?'计划明细'+chevron:people(rows)+' 人 · '+rows.length+' 份计划'+chevron)
      +`<div class="da-toolbar">${btn('export','导出明细')}${btn('report','生成汇报','da-go')}</div>`:'';
    return `<div class="da">${top}${nav.replace('</nav>',bar+'</nav>')}${rows.length?views[page]():`<section class="da-empty">没有符合条件的计划 ${btn('reset','清除筛选','da-link')}</section>`}<dialog class="da-drawer" aria-labelledby="da-title"></dialog></div>`;
  }
  function refresh(){
    document.querySelector('.da').outerHTML=render();
    document.querySelector('.idp-board').scrollTop=0;
  }
  function drawer(title,body,footer='',size=''){
    const el=document.querySelector('.da-drawer');
    el.className='da-drawer '+size;
    el.innerHTML=`<header><h2 id="da-title">${esc(title)}</h2><button data-db="close" aria-label="关闭">×</button></header><div class="da-scroll">${body}</div>${footer?'<footer>'+footer+'</footer>':''}`;
    el.onclick=e=>{if(e.target===el&&e.clientX<el.getBoundingClientRect().left) el.close();};
    el.showModal();
  }
  function details(index){
    const {title,rows,kind}=evidence[index];
    if(!rows.length) return drawer(title,'暂无记录');
    const [headers,cells]=records(rows,kind);
    const orgs=unique(rows.map(r=>r.dept));
    const placeholder=model.demo?'搜索工号或编号':'搜索计划、姓名或工号';
    const tools=`<div class="da-filterbar">
      <input type="search" placeholder="${placeholder}" aria-label="搜索明细">
      ${orgs.length>1?`<label class="da-select"><select aria-label="明细部门"><option value="">全部部门</option>${orgs.map(d=>`<option>${esc(d)}</option>`).join('')}</select>${chevron}</label>`:''}
      <output></output></div>`;
    drawer(title,`<p>${esc(model.scope)}</p>${tools}<div class="da-results"></div>`,btn('filtered-export','导出筛选结果','da-primary'),'da-wide');
    const panel=document.querySelector('.da-drawer');
    const input=panel.querySelector('input');
    const dept=panel.querySelector('select');
    const save=panel.querySelector('[data-db="filtered-export"]');
    let matches=[];
    function filter(){
      const keyword=input.value.trim().toLowerCase();
      matches=rows.filter((row,i)=>(!dept?.value||row.dept===dept.value)&&cells[i].some(v=>String(v).toLowerCase().includes(keyword)));
      panel.querySelector('output').textContent=people(matches)+' 人 · '+matches.length+' 条';
      const list=records(matches,kind)[1].map(row=>row.map(esc));
      if(kind==='follow'){
        list.forEach((cells,i)=>{
          const r=matches[i];
          cells.push(r.tasks.length?btn('proof-'+i,'查看任务','da-link'):'—');
        });
      }
      panel.querySelector('.da-results').innerHTML=matches.length?table(kind==='follow'?[...headers,'']:headers,list):'<p>未找到匹配记录</p>';
      save.disabled=!matches.length;
    }
    panel.querySelector('.da-results').onclick=e=>{
      const trigger=e.target.closest('[data-db^="proof-"]');
      if(!trigger) return;
      const line=trigger.closest('tr');
      const expanded=line.nextElementSibling?.classList.contains('da-proof');
      panel.querySelectorAll('.da-proof').forEach(el=>el.remove());
      panel.querySelectorAll('[data-db^="proof-"]').forEach(el=>el.textContent='查看任务');
      if(expanded) return;
      const r=matches[+trigger.dataset.db.slice(6)];
      trigger.textContent='收起';
      const tasks=r.tasks.map(t=>{
        const stage=r.related.find(s=>s.stageId===t.stageId);
        return [t.taskId,t.stageId,types[t.type],t.due,t.done||'未完成',stage?stage.review||'未提交':'—',stage?.review?stage.reply||'待反馈':'—'].map(esc);
      });
      line.insertAdjacentHTML('afterend',`<tr class="da-proof"><td colspan="${headers.length+1}">${table(['任务编号','阶段','培养方式','截止日期','完成日期','阶段回顾','导师反馈'],tasks)}</td></tr>`);
    };
    input.oninput=filter;
    if(dept) dept.onchange=filter;
    save.onclick=()=>download(title+'.csv',new Blob([csv(records(matches,kind))],{type:'text/csv;charset=utf-8'}));
    filter();
  }
  function departmentPicker(){
    drawer('选择部门',model.orgs.map(dept=>`<label class="da-option"><input type="checkbox" value="${esc(dept)}" ${draft.org.includes(dept)?'checked':''}>${esc(dept)}</label>`).join(''),
      btn('clear-org','全部部门','da-outline')+btn('apply-org','应用','da-primary'),'da-small');
  }
  function rules(){
    const items=model.demo?[
      ['演示数据','这里使用模拟数据。同一工号只算一人，一人可以有多份计划。'],
      ['阶段完成率','只看所选时间内到期的阶段，没安排任务的除外。到统计周期结束时，所有任务都已完成的阶段占比就是完成率。'],
      ['任务','到期任务按截止日期统计，已完成任务按实际完成日期统计。'],
      ['发展方向','每个方向只看所选时间内到期的相关任务。同一学员有多份计划时，合并统计。'],
      ['回顾与辅导','只统计开启了回顾的到期阶段。学员已提交回顾，统计周期结束时还没有导师反馈，就显示“待反馈”。']
    ]:[
      ['计划记录','只统计管理端计划列表中的记录。同一工号只算一人，缺少工号的计划只计入计划数。'],
      ['统计周期','按计划起止日期筛选时，只要计划有一天落在所选时间内，就会计入。'],
      ['计划状态','按周期筛选时，只统计截至期末已创建的计划。状态以当前列表为准。']
    ];
    drawer('统计说明',items.map(([title,desc])=>`<h3>${title}</h3><p>${desc}</p>`).join(''),'','da-small');
  }
  const csv=([headers,rows])=>'\uFEFF'+[headers,...rows].map(r=>r.map(v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
  function download(name,blob){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download=(model.scope+'-'+name).replace(/[\\/:*?"<>|]/g,'-');
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  function exportAll(){
    if(!model.demo) return download('计划.csv',new Blob([csv(records(model.rows))],{type:'text/csv;charset=utf-8'}));
    const {rows,stages,due,done}=model;
    drawer('导出明细',`<p>${esc(model.scope)}</p>`+[['计划',rows,'plan'],['到期阶段与回顾',stages,'stage'],['到期任务',due,'task'],[periodName()+'完成的任务',done,'task']].map(([name,list,kind])=>
      btn('csv-'+ref(name,list,kind).slice(5),name+'<b>'+list.length+' 条</b>'+icon('download'),'da-line')).join(''),'','da-small');
  }
  function reportSections(){
    const {rows,demo,eligible,groups,due,directions,pending,reviews}=model;
    const org=orgStats();

    if(!demo) return [[`${people(rows)} 名学员，共 ${rows.length} 份计划`,'计划已结束，不一定已完成所有任务。',['部门','学员数','计划数','草稿','已结束'],org.map(g=>[g.dept,people(g.plans),g.plans.length,...['草稿','已结束'].map(s=>g.plans.filter(p=>p.status===s).length)])]];
    const [feedbackDept,waiting]=sorted(pending,'dept')[0]||[];
    const [dept,stalled]=sorted(groups[2],'dept')[0]||[];
    const stalledTitle=stalled?`${groups[2].length} 个阶段已到期，但一项任务也没完成，其中 ${stalled.length} 个在${dept}`:'每个有任务的到期阶段都至少完成了一项任务';
    const content=[
      [`${groups[0].length} 个到期阶段已完成全部任务`,`${periodName()}共有 ${model.stages.length} 个阶段到期，完成率为 ${rate(groups[0].length,eligible.length)}。${groups[3].length?'其中 '+groups[3].length+' 个阶段没有安排任务，不计入完成率。':''}`,['到期阶段完成情况','阶段数','占比'],methodNames.map((s,i)=>[s,groups[i].length,rate(groups[i].length,eligible.length)])],
      [`${due.filter(t=>!t.done).length} 项到期任务尚未完成`,`${periodName()}到期的 ${due.length} 项任务中，${due.filter(t=>t.done&&t.done<=t.due).length} 项按期完成，${due.filter(t=>t.done>t.due).length} 项逾期完成。`,['培养方式','到期任务','按期完成','逾期完成','未完成'],types.map((name,i)=>{
        const items=due.filter(t=>t.type===i);
        return [name,items.length,items.filter(t=>t.done&&t.done<=t.due).length,items.filter(t=>t.done>t.due).length,items.filter(t=>!t.done).length];
      })]
    ];
    if(directions.length){
      const gap=[...directions].sort((a,b)=>b.n-b.l-(a.n-a.l))[0];
      content.push([`选择「${gap.skill}」的 ${gap.n} 人中，${gap.n-gap.l} 人${noDueTasks()}`,`有任务到期的 ${gap.l} 人中，${gap.a} 人至少完成了一项。`,['发展方向','选择人数','有任务到期（人）','至少完成一项（人）','没有任务到期（人）'],directions.map(g=>[g.skill,g.n,g.l,g.a,g.n-g.l])]);
    }
    if(model.stages.some(s=>s.hasReview)) content.push([`${pending.length} 份阶段回顾待导师反馈`,waiting?`已提交 ${reviews.length} 份回顾，${feedbackDept}有 ${waiting.length} 份待反馈。`:`已提交 ${reviews.length} 份回顾。`,['部门','已提交','有反馈','待反馈'],org.filter(g=>g.plans.some(p=>p.coach)).map(g=>[g.dept,g.review.length,g.review.length-g.pending.length,g.pending.length])]);
    content.push([stalledTitle,`还有 ${groups[1].length} 个阶段只完成了部分任务。`,['部门','有任务的到期阶段','全部完成','部分完成','均未完成'],org.map(g=>[g.dept,g.n,...g.groups.slice(0,3).map(r=>r.length)])]);
    return content;
  }
  function reportChart(headers,rows){
    const stage=headers[0]==='到期阶段完成情况';
    const skill=headers[0]==='发展方向';
    const metric=stage?1:skill?4:headers[1]==='学员数'?2:headers.length-1;
    const maximum=Math.max(1,...rows.map(r=>+r[metric]));
    return `<div class="da-rank"><b>${headers[metric]}</b>${rows.map((r,i)=>`<div><span>${esc(r[0])}</span><div><i class="c${stage?i:0}" style="width:${percent(r[metric],maximum)}%"></i></div><strong>${r[metric]}${stage?' · '+r[2]:''}</strong></div>`).join('')}</div>`;
  }
  function chapter([title,desc,headers,rows],editable=false){
    const edit=editable?'contenteditable="plaintext-only"':'';
    return `<div><h2 ${edit}>${esc(title)}</h2><p ${edit}>${esc(desc)}</p>${reportChart(headers,rows)}
      ${headers[0]==='到期阶段完成情况'?'':'<details><summary>查看数据表</summary>'+table(headers,rows.map(row=>row.map(esc)))+'</details>'}</div>`;
  }
  function preview(){
    chapters=reportSections();
    drawer('生成汇报',`<p>${esc(model.scope)}</p>${model.demo?trend():''}${chapters.map((item,i)=>`<section class="da-slide">
      <label><input type="checkbox" checked> ${item[2][0]==='部门'?(item[2][1]==='已提交'?'回顾与反馈':'部门对比'):item[2][0]}</label>${chapter(item,true)}</section>`).join('')}`,
      btn('html',icon('download')+'导出 HTML 汇报','da-primary'),'da-report');
  }
  function selected(){
    return [...document.querySelectorAll('.da-slide')].flatMap((s,i)=>s.querySelector('input').checked?
      [[s.querySelector('h2').innerText,s.querySelector('p').innerText,...chapters[i].slice(2)]]:[]);
  }
  function exportHtml(){
    const styles=[...document.styleSheets].find(s=>s.href?.includes('dashboard.css'));
    const css=Array.from(styles.cssRules,r=>r.cssText).join('\n');
    const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>个人发展计划进展报告</title><style>${css}</style>
    <body class="da-file"><main class="da da-report"><h1>个人发展计划进展报告</h1><p>${esc(model.scope)}</p>
    ${model.demo?trend():''}${selected().map(item=>`<section>${chapter(item)}</section>`).join('')}</main></body></html>`;
    download('个人发展计划进展报告.html',new Blob([html],{type:'text/html;charset=utf-8'}));
  }
  document.addEventListener('change',e=>{
    const node=e.target;
    if(!node.closest('.da')) return;
    if(node.closest('.da-slide')){
      document.querySelectorAll('.da footer button').forEach(b=>b.disabled=!selected().length);
      return;
    }
    const key=node.dataset.filter;
    if(!key) return;
    if(key==='source'){
      draft=defaults(node.value);
      return applyFilters();
    }
    draft[key]=node.value;
    if(key==='period'&&!model.demo) node.closest('.da-query').outerHTML=header();
  });
  document.addEventListener('click',e=>{
    const node=e.target.closest('.da [data-db]');
    if(!node) return;
    const key=node.dataset.db;
    const dialog=document.querySelector('.da-drawer');
    if(key.startsWith('focus-')){
      focusSkill=model.directions[+key.slice(6)].skill;
      const top=document.querySelector('.idp-board').scrollTop;
      refresh();
      document.querySelector('.idp-board').scrollTop=top;
      document.querySelector('.da-ranking .chosen').focus({preventScroll:true});
      return;
    }
    if(key==='close') return dialog.close();
    if(key.startsWith('list-')) return details(+key.slice(5));
    if(key.startsWith('page-')) { page=key.slice(5); return refresh(); }
    if(key==='departments') return departmentPicker();
    if(key==='rules') return rules();
    if(key==='report') return preview();
    if(key==='html') return exportHtml();
    if(key==='query') return applyFilters();
    if(key==='reset'){
      draft=defaults(f.source);
      return applyFilters();
    }
    if(key==='apply-org'||key==='clear-org'){
      draft.org=key==='apply-org'?[...dialog.querySelectorAll('input:checked')].map(x=>x.value):[];
      if(draft.org.length===model.orgs.length) draft.org=[];
      dialog.close();
      document.querySelector('.da-query').outerHTML=header();
      return;
    }
    if(key.startsWith('csv-')){
      const {rows,kind,title}=evidence[+key.slice(4)];
      return download(title+'.csv',new Blob([csv(records(rows,kind))],{type:'text/csv;charset=utf-8'}));
    }
    if(key==='export') return exportAll();
  });
  window.IDP_BOARD={render};
})();
