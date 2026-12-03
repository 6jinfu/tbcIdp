(() => {
  'use strict';

  const root = document.querySelector('#student-app');
  const data = window.IDP_STUDENT_DATA;
  const monitorParams = new URLSearchParams(location.search);
  const embeddedMonitor = monitorParams.get('monitor') === '1';
  const storageKey = 'idp-student-local-plans-v1';
  const assistStorageKey = 'idp-student-local-assisting-v1';
  const channelNames = ['邮件', '站内短信', '手机短信', '企业学习门户', '钉钉', '企业微信', '飞书'];
  const runningExampleKey = 'idp-student-running-example-v1';
  const defaultSummary = () => ({fields:[{name:'重点发展内容',type:'文本域',required:true,visible:true,maxLength:50},{name:'达成的结果或效果',type:'文本域',required:true,visible:true,maxLength:1000},{name:'完成度打分',type:'打分',required:true,visible:true},{name:'目标达成/未达成原因分析',type:'文本域',required:true,visible:true,maxLength:1000}]});
  const exampleTemplate = (() => { try { return JSON.parse(localStorage.getItem('idp-templates-design-v1') || '[]').find(t=>t.name==='通用个人发展计划（示例）'); } catch { return null; } })();
  const runningDefault = {name:'岗位能力发展计划',period:'2026-11-01 ~ 2027-01-31',creator:'学员',status:'进行中',description:'围绕岗位能力提升制定行动并进行阶段回顾。',demoRunning:true,steps:{action:exampleTemplate?.steps?.action !== false,review:exampleTemplate?.steps?.review ?? (exampleTemplate?.steps?.stageReview !== false || exampleTemplate?.steps?.planReview !== false)},stageReview:structuredClone(exampleTemplate?.stageReview || defaultSummary()),planReview:structuredClone(exampleTemplate?.planReview || defaultSummary()),summaries:{},phases:[{name:'第一阶段：明确发展目标',start:'2026-11-01',end:'2026-11-30',resources:[{name:'梳理岗位能力差距',type:'自学',description:'结合岗位要求梳理当前能力。'},{name:'产品需求分析',type:'课程',description:'学习需求分析方法。'}]},{name:'第二阶段：实践与复盘',start:'2026-12-01',end:'2027-01-31',resources:[{name:'完成岗位实践任务',type:'自学',description:'将学习内容运用到实际工作。'}]}]};
  let runningExample;
  try { runningExample=JSON.parse(localStorage.getItem(runningExampleKey) || 'null') || runningDefault; } catch { runningExample=runningDefault; }
  if (runningExample.name === '岗位能力发展计划（进行中示例）') runningExample.name = '岗位能力发展计划';
  data.participating.unshift(runningExample);

  const availableTemplates = () => {
    let items = []; try { items = JSON.parse(localStorage.getItem('idp-templates-design-v1') || '[]').filter(t => t.status === '已发布'); } catch {}
    const base={id:'demo-full',name:'通用个人发展计划（示例）',steps:{action:true,commitment:true,review:true},roles:[{name:'学员'},{name:'直属上级',source:'组织直属上级'},{name:'导师',source:'学员选择'}],sections:[{kind:'situation',name:'个人现状总结',enabled:true},{kind:'competency',name:'能力改进项',enabled:true},{kind:'career',name:'职业发展目标',enabled:true},{kind:'special',name:'学员自行发展',enabled:true}],commitment:{learner:'我将认真执行个人发展计划，主动学习并定期回顾。',mentor:'我将为学员提供指导与支持。',required:true},stageReview:defaultSummary(),planReview:defaultSummary()};
    const examples=[{...structuredClone(base),id:'demo-no-commitment',name:'行动计划（免签示例）',steps:{action:true,commitment:false,review:true}},{...structuredClone(base),id:'demo-no-action',name:'发展目标（无行动计划示例）',steps:{action:false,commitment:true,review:true}},{...structuredClone(base),id:'demo-info-only',name:'计划信息（简化流程示例）',steps:{action:false,commitment:false,review:false}}];
    examples.push({...structuredClone(base), id:'demo-multiple-roles', name:'多人辅导角色（示例）', roles:[{name:'学员'},{name:'直属上级',source:'组织直属上级'},{name:'导师',source:'管理员指定',assignedPerson:['张明远','李敏','陈思远','周若宁']},{name:'辅导伙伴',source:'学员选择'}]});
    if (!items.length && localStorage.getItem('idp-templates-design-v1') === null) items.push(base);
    return [...items, ...examples];
  };
  const stepSections = ['人员信息', '计划基本信息', '个人现状总结', '能力改进项', '职业发展目标', '学员自行发展', '领导评价', '自定义栏目'];
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const sectionLabel = value => String(value ?? '').replaceAll('胜任力', '能力');
  const statusClass = (value) => ['已完成', '已结束', '中止'].includes(value) ? 'done' : '';
  const readSaved = () => {
    try { return JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch { return []; }
  };
  try { data.assisting.unshift(...JSON.parse(localStorage.getItem(assistStorageKey) || '[]')); } catch { /* 忽略无法读取的本地演练记录 */ }

  const state = {
    view: 'home',
    homeTab: 'participating',
    category: '全部',
    page: 1,
    nameFilter: '',
    assistQuery: { name: '', student: '', status: '全部', start: '', end: '' },
    selectedAssist: new Set(),
    savedPlans: readSaved(),
    wizard: null,
    drawer: null,
    modal: null,
    toast: '',
    toastTimer: null,
    menu: null,
    competencyFilter: '岗位所需',
    calendar: null,
    calendarMonth: null,
    selectedResources: new Set(),
    reviewPlan: null,
    reviewTab: 'report',
    reviewSection: 0,
    reviewCollapsed: new Set(),
    reviewTask: null,
    summaryEditor: null,
    dispatchPlan: null,
    assistDeleteRow: null,
  };

  function notify(message) {
    state.toast = message;
    render();
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => { state.toast = ''; render(); }, 2300);
  }

  function homeShell() {
    return `<div class="student-shell">
      <header class="student-header"><div class="student-brand"><span class="student-brand-mark">IDP</span><span>个人发展计划</span></div></header>
      <main class="student-home">
        <div class="student-home-tabs">
          <button class="student-home-tab ${state.homeTab === 'participating' ? 'is-active' : ''}" data-st-action="home-tab" data-st-value="participating">我参与的</button>
          <button class="student-home-tab ${state.homeTab === 'assisting' ? 'is-active' : ''}" data-st-action="home-tab" data-st-value="assisting">我辅助的</button>
        </div>
        <div class="student-content">${state.homeTab === 'participating' ? participatingPage() : assistingPage()}</div>
      </main>
    </div>`;
  }

  function allParticipating() {
    const local = state.savedPlans.map((plan, index) => ({ ...plan, local: true, localIndex: index }));
    return [...local, ...data.participating];
  }

  function filteredParticipating() {
    return allParticipating().filter((plan) => {
      const statusOK = state.category === '全部'
        || (state.category === '已结束' ? ['已结束', '已完成', '中止'].includes(plan.status) : plan.status === state.category);
      return statusOK && (!state.nameFilter || plan.name.includes(state.nameFilter));
    });
  }

  function cardAction(plan, index) {
    const finished = ['已完成', '已结束', '中止'].includes(plan.status);
    const label = (plan.demoRunning || (plan.local && plan.status === '进行中')) ? '进入计划' : finished ? '回顾计划' : '编辑计划';
    const action = (plan.demoRunning || (plan.local && plan.status === '进行中')) ? 'enter-running' : finished ? 'review' : 'edit-plan';
    return `<div class="student-card-action">
      <button class="student-action-main" data-st-action="${action}" data-st-index="${index}">${label}</button>
      <button class="student-action-caret" data-st-action="card-menu" data-st-index="${index}" aria-label="更多操作">⌄</button>
      ${state.menu === `card-${index}` ? `<div class="student-popover"><button data-st-action="${action}" data-st-index="${index}">${label}</button><button data-st-action="view-plan" data-st-index="${index}">查看计划</button></div>` : ''}
    </div>`;
  }

  function cover() {
    return `<div class="student-plan-cover"><img class="student-cover-art" src="assets/cover10.png" alt="个人职业发展计划封面"></div>`;
  }

  function planCard(plan, index) {
    const metadata = [plan.period && `期限：${esc(plan.period)}`, `创建人：${esc(plan.creator || '测评管理')}`].filter(Boolean).join('<span>·</span>');
    return `<article class="student-plan-card">
      ${cover()}
      <div class="student-plan-copy">
        <h2 class="student-plan-name" title="${esc(plan.name)}">${esc(plan.name)}</h2>
        <div class="student-plan-meta">${metadata || '计划信息待原站进一步核对'}</div>
        ${plan.mentor ? `<div class="student-plan-mentor">导师：${esc(plan.mentor)}</div>` : ''}
        ${plan.description ? `<div class="student-plan-description">${esc(plan.description)}</div>` : ''}
        <span class="student-plan-status ${statusClass(plan.status)}">${esc(plan.status || '状态待核对')}</span>
      </div>
      ${cardAction(plan, index)}
    </article>`;
  }

  function pagination(total, pageSize, pages, summaryText = null) {
    const pageCount = Math.max(1, pages || Math.ceil(total / pageSize));
    const page = Math.min(state.page, pageCount);
    return `<div class="student-pagination">
      <span class="student-page-count">${summaryText || `共 ${total} 条`}</span>
      <button class="student-page-button" data-st-action="page" data-st-value="${Math.max(1,page - 1)}" ${page === 1 ? 'disabled' : ''}>‹</button>
      ${Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => `<button class="student-page-button ${n === page ? 'is-active' : ''}" data-st-action="page" data-st-value="${n}">${n}</button>`).join('')}
      <button class="student-page-button" data-st-action="page" data-st-value="${Math.min(pageCount,page + 1)}" ${page === pageCount ? 'disabled' : ''}>›</button>
      <select class="student-page-select" aria-label="每页条数"><option>${pageSize}条/页</option></select>
      <span>前往</span><input class="student-jump" value="${page}" data-st-action="jump-page" aria-label="前往页码"/><span>页</span>
    </div>`;
  }

  function emptyBlock(message = '暂无数据') {
    return `<div class="student-empty"><img class="student-empty-icon" src="assets/no-data.png" alt=""><span class="student-empty-copy">${esc(message)}</span></div>`;
  }

  function participatingPage() {
    const choices = ['全部', '草稿', '未开始', '进行中', '已结束'];
    const matching = filteredParticipating();
    const pageCount = Math.max(1, Math.ceil(matching.length / data.participatingPageSize));
    const visible = matching.slice((state.page - 1) * data.participatingPageSize, state.page * data.participatingPageSize);
    return `<div class="student-filter-bar">
      <div class="student-status-tabs">${choices.map((choice) => `<button class="student-status ${state.category === choice ? 'is-active' : ''}" data-st-action="category" data-st-value="${choice}">${choice}</button>`).join('')}</div>
      <span class="student-filter-spacer"></span>
      <button class="student-button primary" data-st-action="new-plan">新建计划</button>
    </div>
    <section class="student-list">
      ${visible.length ? visible.map((plan, index) => planCard(plan, index)).join('') : emptyBlock('暂无相关数据')}
      ${pagination(matching.length, data.participatingPageSize, pageCount)}
    </section>`;
  }

  function assistVisibleRows() {
    return data.assisting.filter((row) => {
      const q = state.assistQuery;
      return (!q.name || row.name.includes(q.name))
        && (!q.student || (row.student || '').includes(q.student))
        && (!q.start || (!!row.period && row.period.split(' ~ ')[1] >= q.start))
        && (!q.end || (!!row.period && row.period.split(' ~ ')[0] <= q.end))
        && (q.status === '全部' || row.status === q.status);
    });
  }

  function assistingPage() {
    const rows = assistVisibleRows();
    const pageCount = Math.max(1, Math.ceil(rows.length / data.assistingPageSize));
    const pageRows = rows.slice((state.page - 1) * data.assistingPageSize, state.page * data.assistingPageSize);
    return `<form class="student-assist-form" data-st-form="assist">
      <div class="student-assist-field"><label>计划名称:</label><input class="student-input" data-st-query="name" value="${esc(state.assistQuery.name)}" placeholder="请输入" /></div>
      <div class="student-assist-field"><label>计划期限:</label><input class="student-input" type="date" data-st-query="start" value="${esc(state.assistQuery.start)}" /><span>~</span><input class="student-input" type="date" data-st-query="end" value="${esc(state.assistQuery.end)}" /></div>
      <div class="student-assist-field"><label>学员:</label><input class="student-input" data-st-query="student" value="${esc(state.assistQuery.student)}" placeholder="请输入" /></div>
      <div class="student-assist-field"><label>状态:</label><select class="student-select" data-st-query="status"><option>全部</option><option>草稿</option><option>进行中</option><option>已结束</option></select></div>
      <button class="student-button primary" type="submit">查询</button><button class="student-button" type="reset" data-st-action="assist-reset">重置</button>
    </form>
    <div class="student-assist-tools">
      <button class="student-button primary" data-st-action="assist-dispatch">下发计划</button>
      <button class="student-button" data-st-action="assist-remind" ${state.selectedAssist.size ? '' : 'disabled'}>催促学习</button>
      <span class="student-selection-note">${state.selectedAssist.size ? `已选择 ${state.selectedAssist.size} 条` : ''}</span>
    </div>
    <div class="student-table-wrap"><table class="student-assist-table"><thead><tr><th><input type="checkbox" data-st-action="assist-select-all" ${pageRows.length && pageRows.every((_,i) => state.selectedAssist.has(i)) ? 'checked' : ''} aria-label="全选" /></th><th>计划名称</th><th>学员</th><th>导师</th><th>计划期限</th><th>创建人</th><th>状态</th><th>操作</th></tr></thead><tbody>
      ${pageRows.length ? pageRows.map((row, index) => `<tr><td><input type="checkbox" data-st-action="assist-select" data-st-index="${index}" ${state.selectedAssist.has(index) ? 'checked' : ''} aria-label="选择 ${esc(row.name)}" /></td><td>${esc(row.name)}</td><td title="${esc(row.student)}">${esc(row.student || '--')}</td><td>${esc(row.mentor || '--')}</td><td>${esc(row.period || '--')}</td><td>${esc(row.creator || '--')}</td><td>${esc(row.status)}</td><td>${row.actions.includes('report') ? `<button class="student-button text" data-st-action="assist-report" data-st-index="${index}">学习报告</button>` : ''}${row.actions.includes('edit') ? `<button class="student-button text" data-st-action="assist-edit" data-st-index="${index}">编辑计划</button>` : ''}${row.actions.includes('delete') ? `<button class="student-button text danger" data-st-action="assist-delete" data-st-index="${index}">删除计划</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="8" class="student-assist-empty">暂无数据</td></tr>'}
    </tbody></table></div>${pagination(rows.length, data.assistingPageSize, pageCount)}`;
  }

  function stepNav() {
    const step=state.wizard.step, config=state.wizard.template?.steps;
    const steps=[{id:1,label:'计划信息'}, ...(config?.action===false?[]:[{id:2,label:'具体行动计划'}]), ...(config?.commitment===false?[]:[{id:3,label:'签署计划承诺'}])];
    const subnav = step===1 ? `<div class="student-step-sublist student-step-info-sublist">${(state.wizard.template ? ['选择模板','计划基本信息','人员信息',...state.wizard.template.sections.filter(x=>x.enabled!==false).map(x=>x.name)] : ['选择模板','计划基本信息']).map((label,index)=>`<button class="student-step-sub ${state.wizard.section===index?'is-active':''}" data-st-action="section" data-st-index="${index}">${esc(sectionLabel(label))}</button>`).join('')}</div>` : '';
    return `<aside class="student-step-card">${steps.map((item,i)=>`<button class="student-step-primary ${step===item.id?'is-active':step>item.id?'is-complete':''}" data-st-action="step" data-st-value="${item.id}"><span class="student-step-number">${step>item.id?'✓':i+1}</span><span class="student-step-name">${item.label}</span></button>${item.id===1?`<div class="student-step-line ${step===1?'student-step-info-line':''}"></div>${subnav}`:(i<steps.length-1?'<div class="student-step-line"></div>':'')}`).join('')}</aside>`;
  }

  function panelTitle(label) { return `<h2 class="student-panel-title">${label}</h2>`; }
  function fieldRow(label, key, max, placeholder, options = {}) {
    const multiline = !!options.multiline;
    const tag = multiline ? 'textarea' : 'input';
    const controlClass = multiline ? 'student-textarea' : 'student-input';
    const value = esc(state.wizard[key] || '');
    const control = multiline
      ? `<textarea class="${controlClass}" data-st-wizard="${key}" maxlength="${max}" placeholder="${esc(placeholder)}">${value}</textarea>`
      : `<input class="${controlClass}" data-st-wizard="${key}" maxlength="${max}" placeholder="${esc(placeholder)}" value="${value}" />`;
    return `<div class="student-form-row"><label class="student-form-label ${options.required ? 'student-required' : ''}">${label}:</label><div class="student-counter-wrap">${control}<span class="student-counter">${(state.wizard[key] || '').length}/${max}</span></div></div>`;
  }

  function calendarPopover() {
    if (!state.calendar) return '';
    const base = state.calendarMonth;
    const month = (offset) => {
      const first = new Date(base.getFullYear(), base.getMonth() + offset, 1);
      const year = first.getFullYear(), number = first.getMonth(), count = new Date(year, number + 1, 0).getDate();
      const blanks = Array.from({length:first.getDay()}, () => '<span></span>').join('');
      const days = Array.from({length:count}, (_, i) => {
        const date = `${year}-${String(number + 1).padStart(2,'0')}-${String(i + 1).padStart(2,'0')}`;
        return `<button type="button" class="student-calendar-day ${[state.wizard.start,state.wizard.end].includes(date) ? 'is-picked' : ''}" data-st-action="calendar-day" data-st-value="${date}" aria-label="${date}">${i + 1}</button>`;
      }).join('');
      return `<div class="student-calendar-month"><div class="student-calendar-header">${offset === 0 ? '<button type="button" data-st-action="calendar-shift" data-st-value="-1" aria-label="上个月">‹</button>' : '<span></span>'}<strong>${year}年 ${number+1}月</strong>${offset === 1 ? '<button type="button" data-st-action="calendar-shift" data-st-value="1" aria-label="下个月">›</button>' : '<span></span>'}</div><div class="student-calendar-grid">${['日','一','二','三','四','五','六'].map(d => `<span class="student-calendar-weekday">${d}</span>`).join('')}${blanks}${days}</div></div>`;
    };
    return `<div class="student-calendar-pop" role="dialog" aria-label="选择${state.calendar === 'start' ? '开始' : '结束'}日期">${month(0)}${month(1)}</div>`;
  }

  const rolePersonDetails = data.rolePersonDetails;
  function rolePeople(role, index) {
    const value = role.source === '组织直属上级' || role.source === '隶属上级' ? '王晓明' : role.source === '管理员指定' ? role.assignedPerson : state.wizard.rolePeople[index];
    return (Array.isArray(value) ? value : String(value || '').split(/[、,，]/)).map(name => String(name).trim()).filter(Boolean);
  }
  function personPanel() {
    const roles=(state.wizard.template?.roles || []).filter(r=>r.name!=='学员');
    return `<section class="student-panel" id="student-section-2">${panelTitle('人员信息')}<div class="student-person-grid"><div class="student-person-item">工号：<strong>3604</strong></div><div class="student-person-item">姓名：<strong>测评管理</strong></div><div class="student-person-item">部门：<strong>22.采购订单</strong></div><div class="student-person-item">岗位：<strong>抖音电商熟手</strong></div></div>${roles.length?`<div class="student-role-list">${roles.map((role,i)=>{const people=rolePeople(role,i), selectable=role.source==='学员选择';return `<div class="student-role-row"><div class="student-role-label"><strong>${role.required?'＊ ':''}${esc(role.name)}</strong><p>${esc(role.source==='组织直属上级'?'隶属上级':role.source || '管理员指定')}</p></div><div class="student-role-people">${people.map((person,j)=>`<div class="student-role-person"><span class="student-role-person-info"><strong>${esc(person)}</strong><span>${rolePersonDetails[person] ? `${esc(rolePersonDetails[person].department)} · ${esc(rolePersonDetails[person].position)}` : '部门、岗位暂无信息'}</span></span>${selectable?`<button type="button" data-st-action="role-remove-person" data-st-index="${i}" data-st-subindex="${j}" aria-label="移除${esc(person)}">移除</button>`:''}</div>`).join('')}${selectable?`<button type="button" class="student-button text student-role-add" data-st-action="role-search-open" data-st-index="${i}">＋ ${people.length?'添加人员':'选择人员'}</button>`:people.length?'':'<span class="student-role-pending">待管理员指定</span>'}</div></div>`;}).join('')}</div>`:''}</section>`;
  }

  function refreshPersonPanel(index) {
    const panel = root.querySelector('#student-section-2');
    if (!panel) return;
    panel.outerHTML = personPanel();
    root.querySelector(`[data-st-action="role-search-open"][data-st-index="${index}"]`)?.focus({preventScroll:true});
  }

  let roleSearch = null;
  function roleSearchResults() {
    const query = roleSearch.query.trim().toLowerCase();
    const names = Object.keys(rolePersonDetails).filter(name => `${name} ${rolePersonDetails[name].department} ${rolePersonDetails[name].position} ${rolePersonDetails[name].employeeId || ''} ${rolePersonDetails[name].username || ''}`.toLowerCase().includes(query));
    return names.length ? names.map(name => `<label class="student-role-search-result"><input type="checkbox" data-role-search-person="${esc(name)}" ${roleSearch.selected.includes(name)?'checked':''}><span><strong>${esc(name)}</strong><span>${esc(rolePersonDetails[name].department)} · ${esc(rolePersonDetails[name].position)}</span></span></label>`).join('') : '<p class="student-role-search-empty">没有找到匹配的人员</p>';
  }
  function openRoleSearch(index) {
    const role=(state.wizard.template.roles || []).filter(r=>r.name!=='学员')[index];
    roleSearch={index,query:'',selected:[...rolePeople(role,index)]};
    root.insertAdjacentHTML('beforeend', `<div class="student-modal-wrap" data-role-search-modal><section class="student-modal student-role-search-modal" role="dialog" aria-modal="true" aria-label="选择${esc(role.name)}"><header class="student-modal-head">选择${esc(role.name)}<button class="student-drawer-close" type="button" data-st-action="role-search-cancel" aria-label="关闭">×</button></header><div class="student-modal-body"><div class="student-search-line"><input class="student-input" data-role-search-query placeholder="请输入用户名/姓名/工号" aria-label="搜索人员"><button type="button" class="student-button primary" data-st-action="role-search-submit">搜索</button></div><div class="student-role-search-results">${roleSearchResults()}</div></div><footer class="student-modal-foot"><button type="button" class="student-button" data-st-action="role-search-cancel">取消</button><button type="button" class="student-button primary" data-st-action="role-search-confirm">确定</button></footer></section></div>`);
    root.querySelector('[data-role-search-query]')?.focus({preventScroll:true});
  }
  function renderKeepingWizardPosition() {
    const top=root.querySelector('.student-wizard-body')?.scrollTop || 0;
    render();
    const body=root.querySelector('.student-wizard-body'); if(body) body.scrollTop=top;
  }

  function basicPanel() {
    return `<section class="student-panel" id="student-section-1">${panelTitle('计划基本信息')}
      <div class="student-form-grid">
        <div class="student-form-stack">
          <div class="student-form-row"><label class="student-form-label student-required">计划名称:</label><div class="student-counter-wrap"><input class="student-input" data-st-wizard="name" maxlength="20" placeholder="请输入计划名称" value="${esc(state.wizard.name)}"/><span class="student-counter">${state.wizard.name.length}/20</span></div></div>
          <div class="student-form-row"><label class="student-form-label student-required">计划期限:</label><div class="student-counter-wrap"><div class="student-date-fields"><span class="student-date-calendar">◷</span><button type="button" class="student-date-button" data-st-action="calendar-open" data-st-value="start" aria-label="开始日期">${esc(state.wizard.start || '开始日期')}</button><span class="student-date-divider">~</span><button type="button" class="student-date-button" data-st-action="calendar-open" data-st-value="end" aria-label="结束日期">${esc(state.wizard.end || '结束日期')}</button></div>${calendarPopover()}</div></div>
          ${fieldRow('计划描述', 'description', 1000, '请描述计划背景、目的等信息', { multiline: true })}
        </div>
        <div class="student-cover-field"><div class="student-cover-label student-required">封面图片：</div>${cover()}<div class="student-cover-controls"><button data-st-action="upload-cover">点击上传</button><button data-st-action="choose-cover">选择封面</button></div></div>
      </div>
    </section>`;
  }

  function currentPanel() {
    return `<section class="student-panel" id="student-section-2">${panelTitle('个人现状总结')}
      <div class="student-subsection">${state.wizard.situationEditing ? `<textarea class="student-textarea" data-st-wizard="situation" placeholder="请输入个人现状总结">${esc(state.wizard.situation)}</textarea><button class="student-button primary" style="margin-top:10px" data-st-action="save-situation">保存</button>` : `<div class="student-info-note">${state.wizard.situation ? esc(state.wizard.situation) : '请添加个人现状总结'}</div><button class="student-section-add" data-st-action="add-situation">＋ 新增</button>`}</div>
    </section>`;
  }

  function competencyItemFields(name, config, person) {
    const details=state.wizard.competencyDetails[name] || {}, values=person.key==='learner' ? details : (details.roles?.[person.key] || {}), fields=config.fields || [];
    const disabled=state.wizard.abilityViewer!==person.key ? 'disabled' : '';
    const attrs=`data-st-ability="${esc(name)}" data-st-ability-person="${esc(person.key)}"`;
    const custom=fields.map((f,j)=>{ if(f.visible===false) return ''; const key=`field:${j}`, value=values[key] || ''; return `<label class="student-ability-field"><span>${f.required?'＊ ':''}${esc(f.name)}</span>${['文本框','单行文本'].includes(f.type) ? `<input class="student-input" ${attrs} data-st-ability-key="${key}" value="${esc(value)}" placeholder="${esc(f.prompt || `请输入${f.name}`)}" ${disabled}>` : `<textarea class="student-textarea" ${attrs} data-st-ability-key="${key}" placeholder="${esc(f.prompt || `请输入${f.name}`)}" ${disabled}>${esc(value)}</textarea>`}</label>`; }).join('');
    return `${!config.hideScores ? `<label class="student-ability-field"><span>${config.scoreRequired?'＊ ':''}分数</span><select class="student-select" ${attrs} data-st-ability-key="score" ${disabled}><option value="">请选择分数</option>${Array.from({length:21},(_,i)=>i*5).map(n=>`<option value="${n}" ${String(values.score ?? '')===String(n)?'selected':''}>${n}</option>`).join('')}</select></label><label class="student-ability-field"><span>${config.scoreRequired?'＊ ':''}打分理由</span><textarea class="student-textarea" ${attrs} data-st-ability-key="reason" placeholder="请输入打分理由" ${disabled}>${esc(values.reason || '')}</textarea></label>` : ''}${custom}`;
  }

  function competencyPanel() {
    const categories = ['公司制度（费用管理、合同管理等）', '公司平台系统操作', '抖音平台工具操作', '行业知识：达人生态情况', '行业知识：行业趋势、竞品动态'];
    const leadership = ['企业培训产品知识', '商业敏感度', '数据驱动迭代', '项目管理与推进', '产品规划与设计', '市场洞察与用户研究'];
    const marked = state.wizard.competencies;
    const people=[{key:'learner',label:'学员 · 测评管理'},...(state.wizard.template?.roles || []).filter(r=>r.name!=='学员').flatMap((role,i)=>rolePeople(role,i).map(name=>({key:`${i}:${name}`,label:`${role.name} · ${name}`})))];
    if(!people.some(person=>person.key===state.wizard.abilityViewer)) state.wizard.abilityViewer='learner';
    const config=state.wizard.template?.sections?.find(s=>s.kind==='competency') || {}; 
    const tags = (items) => items.map((item) => `<button class="student-competency-tag ${marked.includes(item) ? 'is-selected' : ''}" data-st-action="competency-toggle" data-st-value="${esc(item)}" aria-pressed="${marked.includes(item)}" ${config.allowCompetencyMarking===false?'disabled':''}>${esc(item)}</button>`).join('');
    return `<section class="student-panel" id="student-section-3">${panelTitle('能力改进项')}
      <div class="student-review-radars student-wizard-radars">${competencyChart('能力要求', categories, [3,3,3,3,2], config.hideScores)}${competencyChart('领导力要求', leadership, [2,2,2,2,2,1], config.hideScores)}</div>
      <div class="student-competency-tags"><div><span>能力要求：</span><div>${tags(categories)}</div></div><div><span>领导力要求：</span><div>${tags(leadership)}</div></div></div>
      ${marked.length ? `<details class="student-marked-competencies" open><summary><span>${esc(config.markedTitle?.trim() || '已标记的能力项')}</span><span class="student-marked-chevron" aria-hidden="true">⌃</span></summary><div class="student-ability-viewer"><label>角色视角 <select class="student-select" data-ability-viewer>${people.map(person=>`<option value="${esc(person.key)}" ${person.key===state.wizard.abilityViewer?'selected':''}>${esc(person.label)}</option>`).join('')}</select></label></div><div class="student-marked-list">${marked.map(item => `<div class="student-marked-item"><div class="student-marked-name">${esc(item)}</div>${people.map(person=>`<div class="student-ability-person"><strong>${esc(person.label)}</strong><div class="student-ability-fields">${competencyItemFields(item,config,person)}</div></div>`).join('')}</div>`).join('')}</div></details>` : '<div class="student-info-note">可以点击上方能力标签选择本次计划需要进行改进的能力项</div>'}
    </section>`;
  }

  function careerPanel() {
    return `<section class="student-panel" id="student-section-4">${panelTitle('职业发展目标')}
      
      <div class="student-narrative-fields">${fieldRow('主要优势', 'strengths', 1000, '请输入主要优势', { multiline: true })}${fieldRow('待发展项', 'development', 1000, '请输入待发展项', { multiline: true })}${fieldRow('个人发展目标', 'goal', 1000, '请输入个人发展目标', { multiline: true })}</div>
    </section>`;
  }

  function selfDevelopmentPanel() {
    return `<section class="student-panel" id="student-section-5">${panelTitle('学员自行发展')}
      <div class="student-subsection">${state.wizard.selfDevelopment.map((item, index) => `<div class="student-resource-row"><span>${esc(item)}</span><button data-st-action="remove-self-development" data-st-index="${index}">删除</button></div>`).join('')}${state.wizard.selfDraftOpen ? `<textarea class="student-textarea" data-st-wizard="selfDraft" placeholder="请输入学员自行发展内容">${esc(state.wizard.selfDraft)}</textarea><button class="student-button primary" style="margin-top:10px" data-st-action="save-self-development">保存</button>` : `<button class="student-section-add" data-st-action="add-self-development">＋ 新增</button>`}</div>
    </section>`;
  }

  function reviewPanel() {
    return `<section class="student-panel" id="student-section-6">${panelTitle('领导评价')}
      ${state.wizard.reviews.map((item, index) => `<div class="student-review-field"><button class="student-review-delete" data-st-action="remove-review" data-st-index="${index}">删除</button><div class="student-form-row"><label class="student-form-label ${item.required ? 'student-required' : ''}">${esc(item.label)}:</label><div class="student-counter-wrap">${item.multiline ? `<textarea class="student-textarea" data-st-review="${index}" maxlength="${item.max}" placeholder="${esc(item.placeholder)}">${esc(item.value)}</textarea>` : `<input class="student-input" data-st-review="${index}" maxlength="${item.max}" placeholder="${esc(item.placeholder)}" value="${esc(item.value)}"/>`}<span class="student-counter">${item.value.length}/${item.max}</span></div></div>${item.required ? '<p class="student-section-help">这是必填的噢</p>' : ''}</div>`).join('')}
      <button class="student-section-add" data-st-action="add-review">＋ 新增</button>
    </section>`;
  }

  function customPanel() {
    return `<section class="student-panel" id="student-section-7">${panelTitle('自定义栏目')}
      ${state.wizard.customFields.map((item, index) => `<div class="student-review-field"><button class="student-review-delete" data-st-action="remove-custom" data-st-index="${index}">删除</button><div class="student-form-row"><label class="student-form-label">${esc(item.label)}:</label><div class="student-counter-wrap"><textarea class="student-textarea" data-st-custom="${index}" maxlength="1000" placeholder="${esc(item.placeholder)}">${esc(item.value)}</textarea><span class="student-counter">${item.value.length}/1000</span></div></div></div>`).join('')}
      <button class="student-section-add" data-st-action="add-custom">＋ 新增</button>
    </section>`;
  }

  function templatePanel() {
    const templates = availableTemplates();
    const selected = state.wizard.template;
    return `<section class="student-panel" id="student-section-0">${panelTitle('选择模板')}<div class="student-template-field"><label for="student-template-select"><span class="student-action-required">*</span> 计划模板：</label><div><select id="student-template-select" class="student-select" data-st-template aria-label="计划模板" ${templates.length ? '' : 'disabled'}><option value="">${templates.length ? '请选择模板' : '暂无可用模板'}</option>${templates.map(t=>`<option value="${esc(t.id)}" ${selected?.id === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div></div></section>`;
  }
  function configuredSection(item, i) {
    const kind = item.kind || ({'个人现状总结':'situation','胜任力改进项':'competency','能力改进项':'competency','职业发展目标':'career','学员自行发展':'special'}[item.name] || 'custom');
    const panels = {situation:currentPanel, competency:competencyPanel, career:careerPanel, special:selfDevelopmentPanel};
    if (kind==='career' && item.fields?.length) return `<section class="student-panel" id="student-section-${i+3}">${panelTitle(esc(sectionLabel(item.name)))}${item.hint?`<p>${esc(item.hint)}</p>`:''}${item.fields.map((f,j)=>`<label class="student-drawer-row"><span>${f.required?'＊ ':''}${esc(f.name)}</span><textarea class="student-textarea" data-st-template-field="${i}:${j}" placeholder="${esc(f.prompt||'请输入')}">${esc(state.wizard.templateFields[`${i}:${j}`]||'')}</textarea></label>`).join('')}</section>`;
    if (panels[kind]) {
      let panel = panels[kind]().replace(/id="student-section-\d+"/, `id="student-section-${i+3}"`).replace(panelTitle(({situation:'个人现状总结',competency:'能力改进项',career:'职业发展目标',special:'学员自行发展'})[kind]), panelTitle(esc(sectionLabel(item.name))));
      if (kind === 'special' && item.hint) panel = panel.replace(panelTitle(esc(sectionLabel(item.name))), `${panelTitle(esc(sectionLabel(item.name)))}<p class="student-section-hint">${esc(item.hint)}</p>`);
      return panel;
    }
    return `<section class="student-panel" id="student-section-${i+3}">${panelTitle(esc(sectionLabel(item.name)))}${item.hint?`<p>${esc(item.hint)}</p>`:''}${(item.fields||[]).map((f,j)=>`<label class="student-drawer-row"><span>${f.required?'＊ ':''}${esc(f.name)}</span>${['文本框','单行文本'].includes(f.type)?`<input class="student-input" data-st-template-field="${i}:${j}" value="${esc(state.wizard.templateFields[`${i}:${j}`]||'')}" placeholder="${esc(f.prompt||'请输入')}">`:`<textarea class="student-textarea" data-st-template-field="${i}:${j}" placeholder="${esc(f.prompt||'请输入')}">${esc(state.wizard.templateFields[`${i}:${j}`]||'')}</textarea>`}</label>`).join('')}</section>`;
  }
  function stepOne() {
    const t=state.wizard.template;
    return `${templatePanel()}${basicPanel()}${t ? personPanel()+t.sections.filter(x=>x.enabled!==false).map(configuredSection).join('') : ''}`;
  }

  function stageCard(phase, index) {
    const form = state.wizard.template?.action?.form || {};
    const customActions = form.actionFields || [{key:'actionType',name:form.typeName,visible:form.typeVisible,required:form.typeRequired,hint:form.typeHint,options:form.typeOptions,type:'下拉选择'}];
    const resources = phase.resources || [];
    const config = state.wizard.template?.action?.form || {};
    const competencySection = state.wizard.template?.sections?.find(item => item.kind === 'competency' && item.enabled !== false);
    const allCompetencies = competencySection ? ['公司制度（费用管理、合同管理等）','公司平台系统操作','抖音平台工具操作','行业知识：达人生态情况','行业知识：行业趋势、竞品动态','企业培训产品知识','商业敏感度','数据驱动迭代','项目管理与推进','产品规划与设计','市场洞察与用户研究'] : [];
    const choices = [...new Set([...state.wizard.competencies.filter(name => allCompetencies.includes(name)), ...allCompetencies, ...(phase.competencies || [])])];
    return `<article class="student-action-card" id="student-stage-${index}"><div class="student-action-card-head"><button class="student-button text" data-st-action="remove-stage" data-st-index="${index}">删除</button></div>
      <label class="student-action-field"><span><span class="student-action-required">*</span> 行动计划名称：</span><input class="student-input" data-st-phase="name" data-st-index="${index}" value="${esc(phase.name || '')}" placeholder="请输入行动计划名称"></label>
      ${customActions.map((f,i)=>{if(f.visible===false)return '';const key=f.key || (i===0?'actionType':`customAction${i}`), value=phase[key] || '', attr=`data-st-phase="${esc(key)}" data-st-index="${index}"`;return `<label class="student-action-field"><span>${f.required?'<span class="student-action-required">*</span> ':''}${esc(f.name || '自定义字段')}：</span><div>${f.hint?`<p>${esc(f.hint)}</p>`:''}${f.type==='下拉选择'?`<select class="student-input" ${attr}><option value="">请选择</option>${(f.options || []).map(option=>`<option ${value===option?'selected':''}>${esc(option)}</option>`).join('')}</select>`:f.type==='文本域'?`<textarea class="student-textarea" ${attr}>${esc(value)}</textarea>`:`<input class="student-input" ${attr} value="${esc(value)}">`}</div></label>`;}).join('')}
      ${config.competencyVisible === true ? `<div class="student-action-field"><span>${config.competencyRequired ? '<span class="student-action-required">*</span> ' : ''}关联能力项：</span><div>${config.competencyHint ? `<p>${esc(config.competencyHint)}</p>` : ''}${choices.length ? `<div class="student-competency-choices">${choices.map(name => `<label><input type="checkbox" data-st-phase-competency="${esc(name)}" data-st-index="${index}" ${(phase.competencies || []).includes(name) ? 'checked' : ''}> ${esc(name)}${state.wizard.competencies.includes(name) ? '（已标记）' : ''}</label>`).join('')}</div>` : '<span>暂无可关联的能力项，请先在计划信息中启用能力项。</span>'}</div></div>` : ''}
      <div class="student-action-field"><span>学习周期：</span><div class="student-action-dates"><input class="student-input" type="date" data-st-phase="start" data-st-index="${index}" value="${esc(phase.start || '')}" aria-label="学习周期开始日期"><span>至</span><input class="student-input" type="date" data-st-phase="end" data-st-index="${index}" value="${esc(phase.end || '')}" aria-label="学习周期结束日期"></div></div>
      <div class="student-action-activities"><strong>培养活动</strong><div class="student-action-methods">${[['custom','自学'],['course','课程'],['live','直播'],['material','资料']].filter(([,label]) => (state.wizard.template?.action?.form?.activities || ['自学','课程','直播','资料']).includes(label)).map(([kind,label]) => `<button class="student-button" data-st-action="resource-type" data-st-index="${index}" data-st-value="${kind}">＋ ${label}</button>`).join('')}</div>
      <div class="student-action-list">${resources.length ? `<div class="student-action-list-head"><span>活动名称</span><span>类型</span><span>操作</span></div>${resources.map((item, ri) => `<div class="student-action-list-row"><span>${esc(item.name || item)}</span><span>${esc(item.type === '自定义' ? '自学' : item.type || '课程')}</span><span>${['自定义','自学'].includes(item.type) ? `<button class="student-button text" data-st-action="edit-resource" data-st-index="${index}" data-st-subindex="${ri}">编辑</button>` : ''}<button class="student-button text" data-st-action="remove-resource" data-st-index="${index}" data-st-subindex="${ri}">移除</button></span></div>`).join('')}` : '<p class="student-action-empty">暂无培养活动</p>'}</div></div></article>`;
  }

  function stepTwo() {
    return `<section class="student-panel student-action-panel">${state.wizard.phases.map(stageCard).join('')}<button class="student-button" data-st-action="add-stage">＋ 添加行动计划</button></section>`;
  }

  function safePromiseHTML(html) {
    const doc=new DOMParser().parseFromString(html, 'text/html');
    const allowed=new Set(['B','STRONG','I','EM','U','UL','OL','LI','P','DIV','BR']);
    const clean=node=>node.nodeType===Node.TEXT_NODE ? esc(node.textContent) : node.nodeType!==Node.ELEMENT_NODE ? '' : allowed.has(node.tagName) ? `<${node.tagName.toLowerCase()}>${Array.from(node.childNodes).map(clean).join('')}</${node.tagName.toLowerCase()}>` : Array.from(node.childNodes).map(clean).join('');
    return Array.from(doc.body.childNodes).map(clean).join('');
  }

  function stepThree() {
    const w=state.wizard, c=w.template?.commitment || {}, options=[c.learner].filter(Boolean);
    const today = new Date().toLocaleDateString('sv-SE');
    return `<section class="student-panel"><h2 class="student-panel-title">测评管理承诺：</h2><div class="student-promise">${options.length?`<div class="student-promise-options">${options.map(text=>`<button type="button" class="student-promise-option" data-st-action="promise-option" ${w.localCommit?'disabled':''}>${esc(text)}</button>`).join('')}</div>`:''}<div class="student-promise-editor"><div class="student-promise-toolbar" role="toolbar" aria-label="承诺内容格式"><button type="button" data-st-action="promise-format" data-st-value="bold" aria-label="粗体" ${w.localCommit?'disabled':''}><strong>B</strong></button><button type="button" data-st-action="promise-format" data-st-value="italic" aria-label="斜体" ${w.localCommit?'disabled':''}><em>I</em></button><button type="button" data-st-action="promise-format" data-st-value="underline" aria-label="下划线" ${w.localCommit?'disabled':''}><u>U</u></button><button type="button" data-st-action="promise-format" data-st-value="insertUnorderedList" aria-label="无序列表" ${w.localCommit?'disabled':''}>• 列表</button><button type="button" data-st-action="promise-format" data-st-value="insertOrderedList" aria-label="有序列表" ${w.localCommit?'disabled':''}>1. 列表</button></div><div class="student-promise-input" contenteditable="${!w.localCommit}" role="textbox" aria-label="承诺内容" aria-multiline="true" data-st-promise>${w.promiseHTML ? safePromiseHTML(w.promiseHTML) : esc(w.promiseText || '')}</div><div class="student-promise-count"><span>${(w.promiseText || '').length} 字</span></div></div><div class="student-promise-signature"><span>承诺人：测评管理</span><span>日期：${esc(w.promiseDate || today)}</span>${w.localCommit?'<span class="student-promise-signed">已承诺</span>':'<button type="button" class="student-button primary" data-st-action="promise-sign">我承诺！</button>'}</div></div></section>`;
  }

  function wizardFooter() {
    const step = state.wizard.step;
    return `<footer class="student-wizard-footer"><button class="student-button" data-st-action="exit-wizard">退出</button>${step > 1 ? '<button class="student-button primary" data-st-action="wizard-back">上一步</button>' : ''}${step < 3 ? '<button class="student-button primary" data-st-action="wizard-next">下一步</button>' : '<button class="student-button primary" data-st-action="finish-local" ' + (state.wizard.template?.commitment?.required !== false && !state.wizard.localCommit ? 'disabled' : '') + '>开始计划</button>'}<button class="student-button primary" data-st-action="save-draft">保存</button></footer>`;
  }

  function wizardPage() {
    return `<div class="student-wizard"><header class="student-wizard-header"><span class="student-wizard-title">${state.wizard.mode === 'edit' ? '编辑计划' : '新建计划'}</span><button class="student-wizard-close" data-st-action="exit-wizard" aria-label="关闭">×</button></header>
      <div class="student-wizard-body"><div class="student-wizard-layout">${stepNav()}<main class="student-wizard-main">${state.wizard.step === 1 ? stepOne() : state.wizard.step === 2 ? stepTwo() : stepThree()}</main></div></div>${wizardFooter()}</div>`;
  }

  function competencyChart(title, labels, values, hideScores = false) {
    const cx = 240, cy = 160, radius = 92, count = labels.length;
    const point = (i, level) => { const angle = -Math.PI / 2 - 2 * Math.PI * i / count; return [cx + Math.cos(angle) * radius * level / 5, cy + Math.sin(angle) * radius * level / 5]; };
    const points = (levels) => levels.map((level, i) => point(i, level).join(',')).join(' ');
    return `<div class="student-radar"><h3>${esc(title)}</h3><svg viewBox="0 0 480 320" role="img" aria-label="${esc(title)}雷达图">${[1,2,3,4,5].map((level) => `<polygon points="${points(labels.map(() => level))}" fill="none" stroke="#e9ebee"/>`).join('')}${labels.map((label, i) => { const [x,y] = point(i, 5), [tx,ty] = point(i, 5.45); const anchor = Math.abs(tx-cx) < 10 ? 'middle' : tx < cx ? 'end' : 'start'; const chars = Array.from(label); const lines = []; for (let j = 0; j < chars.length; j += 8) lines.push(chars.slice(j,j+8).join('')); const labelY = ty - (i === 0 ? 14 : 0) - (lines.length - 1) * 7; return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#e9ebee"/><text x="${tx}" y="${labelY}" text-anchor="${anchor}" dominant-baseline="middle">${lines.map((line, index) => `<tspan x="${tx}" dy="${index ? 14 : 0}">${esc(line)}</tspan>`).join('')}</text>`; }).join('')}${(hideScores ? [] : [1,2,3,4,5]).map((level) => `<text x="${cx-6}" y="${cy-radius*level/5+4}" text-anchor="end" fill="#aaa">L${level}</text>`).join('')}<polygon points="${points(values)}" fill="none" stroke="#f1514a" stroke-width="2"/>${values.map((v,i) => { const [x,y] = point(i,v); return `<circle cx="${x}" cy="${y}" r="3.5" fill="#f1514a"/>`; }).join('')}<circle cx="${cx}" cy="${cy}" r="4" fill="#2684ed"/></svg><div class="student-radar-legend"><span>岗位所需</span><span>个人能力</span><span>第三方测得</span></div></div>`;
  }

  function reviewCompetencies() {
    const ability = ['公司制度（费用管理、合同管理等）', '公司平台系统操作', '抖音平台工具操作', '行业知识：达人生态情况', '行业知识：行业趋势、竞品动态'];
    const leadership = ['企业培训产品知识', '商业敏感度', '数据驱动迭代', '项目管理与推进', '产品规划与设计', '市场洞察与用户研究'];
    const full = ['公司制度（费用管理、合同管理等）', '公司平台系统操作', '抖音平台工具操作', '行业知识：达人生态情况', '行业知识：行业趋势、竞品动态'];
    return `<div class="student-review-radars">${competencyChart('能力要求', ability, [3,3,3,3,2])}${competencyChart('领导力要求', leadership, [2,2,2,2,2,1])}</div><div class="student-review-tags"><p>能力要求： ${full.map((name) => `<span>${esc(name)}</span>`).join('')}</p><p>领导力要求： ${leadership.map((name) => `<span>${esc(name)}</span>`).join('')}</p></div>${emptyBlock('暂无数据')}`;
  }

  function reviewPage() {
    const plan = state.reviewPlan || {};
    const phases = plan.phases || [];
    const reviewEnabled = plan.steps?.review ?? (plan.steps?.stageReview !== false || plan.steps?.planReview !== false);
    const showStage = plan.steps?.action !== false && reviewEnabled;
    const showPlan = reviewEnabled;
    const resources = (phase) => phase.resources || [];
    const resourceName = (item) => typeof item === 'string' ? item : item.name || item.title || '';
    const dates = (phase) => `${esc(phase.start || '')} ～ ${esc(phase.end || '')}`;
    const summaryKey=state.reviewSection===0?'plan':`stage-${state.reviewSection-1}`;
    const fields = (state.reviewSection===0 ? plan.planReview : plan.stageReview)?.fields || defaultSummary().fields;
    const competencySection = (plan.template?.sections || []).filter(item=>item.enabled!==false).findIndex(item=>(item.kind || ({'胜任力改进项':'competency','能力改进项':'competency'}[item.name]))==='competency');
    const competencyFields = competencySection < 0 ? [] : (plan.template.sections.filter(item=>item.enabled!==false)[competencySection].fields || []);
    const competencyValues = competencyFields.map((field,j)=>`<p class="student-review-custom-field"><strong>${esc(field.name)}：</strong>${esc(plan.templateFields?.[`${competencySection}:${j}`] || '暂无')}</p>`).join('');
    const abilityDetails = (plan.competencies || []).map(name=>{ const values=plan.competencyDetails?.[name] || {}; const rows=[...(values.score?[`<p>能力评分：L${esc(values.score)}</p>`]:[]),...(values.reason?[`<p>评分理由：${esc(values.reason)}</p>`]:[]),...competencyFields.map((field,j)=>values[`field:${j}`] ? `<p>${esc(field.name)}：${esc(values[`field:${j}`])}</p>` : '')].join(''); return `<div class="student-review-ability"><strong>${esc(name)}</strong>${rows}</div>`; }).join('');
    const info = `<div class="student-review-info"><div class="student-review-hero">${cover()}<div><h1 class="student-plan-name">${esc(plan.name)}</h1><p>计划期限： ${esc(plan.period || '--')}</p><p>学员： ${esc(plan.learner || '测评管理')}</p>${plan.description ? `<p>${esc(plan.description)}</p>` : ''}</div></div>
      <section><h2>个人现状总结</h2>${plan.situation ? `<p>${esc(plan.situation)}</p>` : emptyBlock('请联系学员添加个人现状总结')}</section>
      <section><h2>能力改进项</h2>${['产品需求管理能力发展计划', '客户需求分析能力提升计划'].includes(plan.name) ? reviewCompetencies() : (plan.competencies?.length ? abilityDetails : '<p>暂无数据</p>')}${competencyValues && !Object.keys(plan.competencyDetails || {}).length ? competencyValues : ''}</section>
      <section><h2>职业发展目标</h2><p>主要优势：${esc(plan.strengths || '暂无')}</p><p>待发展项：${esc(plan.development || '暂无')}</p><p>个人发展目标：${esc(plan.goal || '暂无')}</p></section>
      <section><h2>学员自行发展</h2><p>${esc((plan.selfDevelopment || []).join('、') || '暂无数据')}</p></section>
      <section><h2>领导评价</h2><p>绩效情况：${esc(plan.performance || '暂无')}</p><p>领导评价：暂无</p></section>
      <section><h2>自定义栏目</h2><p>自定义字段：${esc(plan.customFields?.[0]?.value || '暂无')}</p></section>${plan.name === '产品需求管理能力发展计划' ? '<section><h2>计划承诺</h2><p>测评管理承诺：</p><p>承诺人：测评管理　日期：2026-04-30 09:59:25</p></section>' : plan.name === '客户需求分析能力提升计划' ? '<section><h2>计划承诺</h2><p>测评管理承诺：</p><p>暂无签署</p></section>' : ''}</div>`;
    const task = (phases.length || (showPlan && (plan.demoRunning || plan.local))) ? `<div class="student-review-tasks">${phases.map((phase, i) => `<section class="student-task-phase"><button class="student-task-heading" data-st-action="review-collapse" data-st-index="${i}"><strong>${esc(phase.name)}</strong><span>阶段期限： ${dates(phase)}　${state.reviewCollapsed.has(i) ? '⌄' : '⌃'}</span></button>${state.reviewCollapsed.has(i) ? '' : `${phase.competencies?.length ? `<div class="student-task-row">关联能力项：${phase.competencies.map(esc).join('、')}</div>` : ''}${resources(phase).map((item) => `<div class="student-task-row"><span class="student-task-icon">✎</span>${esc(resourceName(item))}<span class="student-task-person">测评管理</span><span class="student-task-description">简介：${esc(item.description || '')}</span></div>`).join('')}${showStage ? `<div class="student-task-row"><span class="student-task-icon">▤</span>${esc(phase.name)}的阶段回顾${(plan.demoRunning || plan.local) && plan.summaries?.[`stage-${i}`] ? ' <span class="student-summary-done">已完成</span>' : ''}${(plan.demoRunning || plan.local) ? `<button class="student-button text student-summary-action" data-st-action="summary-open" data-st-index="${i}" data-st-value="stage">阶段总结</button>` : ''}</div>` : ''}`}</section>`).join('')}${showPlan ? `<section class="student-task-phase"><div class="student-task-heading"><strong>计划总结</strong>${plan.demoRunning ? '' : '<span>阶段期限：</span>'}</div><div class="student-task-row"><span class="student-task-icon">▤</span>${esc(plan.name)}${(plan.demoRunning || plan.local) && plan.summaries?.plan ? ' <span class="student-summary-done">已完成</span>' : ''}${(plan.demoRunning || plan.local) ? `<button class="student-button text student-summary-action" data-st-action="summary-open" data-st-value="plan">计划回顾</button>` : ''}</div></section>` : ''}</div>` : emptyBlock('暂无相关数据');
    const report = `<div class="student-report"><div class="student-report-hero"><div><h1>${esc(plan.name)}-学习报告</h1><p>计划期限： ${esc(plan.period || '--')}</p><p>学员：测评管理　部门：22.采购订单</p><p>岗位：抖音电商熟手</p><p>导师：${esc(plan.mentor || '')}</p><p>计划描述：${esc(plan.description || '')}</p></div>${cover()}</div><h2>计划完成情况（完成度：0%）</h2>${phases.map((phase, phaseIndex) => `<section class="student-report-phase"><div class="student-report-phase-title"><span>${esc(phase.name)}</span><span>${dates(phase)}</span></div><div class="student-report-phase-content"><p>已完成（0）</p><p class="student-muted">没有已完成的任务</p><hr><p>未完成（${resources(phase).length}）</p>${resources(phase).map((item, itemIndex) => `<div class="student-report-task"><button data-st-action="review-task" data-st-index="${phaseIndex}" data-st-value="${itemIndex}">${esc(resourceName(item))}</button><span>学习心得：0　求助记录：0</span></div>`).join('')}</div></section>`).join('')}<h2>计划及各阶段回顾</h2><div class="student-report-tabs">${['计划回顾', ...phases.map((phase) => phase.name)].map((label, i) => `<button class="${state.reviewSection === i ? 'is-active' : ''}" data-st-action="review-section" data-st-index="${i}">${esc(label)}</button>`).join('')}</div><div class="student-report-fields">${fields.map((field,i) => field.visible===false?'':`<h3>${esc(field.name)}：</h3><p>${esc(plan.summaries?.[summaryKey]?.[i] || '暂无数据')}</p>`).join('')}</div></div>`;
    const known = ['产品需求管理能力发展计划', '客户需求分析能力提升计划'].includes(plan.name) || plan.local || plan.demoRunning;
    const content = known ? (state.reviewTab === 'info' ? info : state.reviewTab === 'task' ? task : report) : `<div class="student-review-tasks"><p>此计划的详细内容尚未采集。</p></div>`;
    const tabs = [['info','计划信息'],['task','任务目录'], ...(!plan.demoRunning && (!embeddedMonitor || plan.status === '已结束') ? [['report','学习报告']] : [])];
    return `<div class="student-wizard student-review-shell"><header class="student-review-header"><div class="student-review-tabs">${tabs.map(([id,label]) => `<button class="${state.reviewTab === id ? 'is-active' : ''}" data-st-action="review-tab" data-st-value="${id}">${label}</button>`).join('')}</div>${state.reviewTab === 'report' ? '<button class="student-button primary" data-st-action="review-export">导出</button>' : ''}<button class="student-wizard-close" data-st-action="close-review" aria-label="关闭">×</button></header><main class="student-wizard-body student-review-body">${content}</main><footer class="student-wizard-footer"><button class="student-button primary" data-st-action="close-review">退出</button></footer></div>`;
  }

  function drawerView() {
    if (!state.drawer) return '';
    if (state.drawer.type === 'settings') return settingsDrawer();
    if (state.drawer.type === 'coursePicker') return coursePicker();
    if (state.drawer.type === 'customResource') return customResourceDrawer();
    if (state.drawer.type === 'otherResource') return otherResourceDrawer();
    if (state.drawer.type === 'mentor') return mentorDrawer();
    if (state.drawer.type === 'cover') return coverDrawer();
    return '';
  }

  function reviewTaskDrawer() {
    if (!state.reviewTask) return '';
    const { phaseIndex, itemIndex, tab } = state.reviewTask;
    const phase = state.reviewPlan.phases[phaseIndex];
    const item = phase.resources[itemIndex];
    const task = typeof item === 'string' ? { name: item } : item;
    return `<div class="student-dim" data-st-action="review-task-close"></div><aside class="student-drawer student-review-task-drawer" role="dialog" aria-modal="true" aria-label="任务详情"><header class="student-drawer-head">任务详情<button class="student-drawer-close" data-st-action="review-task-close" aria-label="关闭">×</button></header><div class="student-drawer-body"><div class="student-task-detail-fields"><label>任务名称：<div>${esc(task.name || task.title || '')}</div></label><label>关键行动计划/执行措施：<div>${esc(task.description || '')}</div></label><label>任务时间：<div>${esc(phase.start || '')} ~ ${esc(phase.end || '')}</div></label><label>完成标准：<div>${esc(task.standard || '')}</div></label></div><div class="student-task-detail-tabs"><button class="${tab === 'experience' ? 'is-active' : ''}" data-st-action="review-task-tab" data-st-value="experience">学习心得</button><button class="${tab === 'help' ? 'is-active' : ''}" data-st-action="review-task-tab" data-st-value="help">求助记录</button></div><div class="student-task-detail-empty"><img src="assets/no-data.png" alt=""><span>${tab === 'experience' ? '学员未留下任何学习心得' : '学员未记录任何求助记录'}</span></div></div><footer class="student-drawer-footer"><button class="student-button" data-st-action="review-task-close">取消</button><button class="student-button primary" data-st-action="review-task-close">确定</button></footer></aside>`;
  }

  function summaryDrawer() {
    if(!state.summaryEditor) return '';
    const e=state.summaryEditor, isPlan=e.key==='plan', title=isPlan?'计划回顾':'阶段总结', fields=state.reviewPlan[isPlan?'planReview':'stageReview'].fields, scores=[0,...Array.from({length:18},(_,i)=>15+i*5)];
    return `<div class="student-dim" data-st-action="summary-close"></div><aside class="student-drawer" role="dialog" aria-modal="true" aria-label="${title}"><header class="student-drawer-head">${title}<button class="student-drawer-close" data-st-action="summary-close" aria-label="关闭">×</button></header><div class="student-drawer-body">${fields.map((f,i)=>f.visible===false?'':`<label class="student-drawer-row"><span>${f.required?'<span class="student-action-required">*</span> ':''}${esc(f.name)}</span>${f.type==='打分' ? `<select class="student-input" data-st-summary="${i}"><option value="">${esc(f.prompt || '请选择')}</option>${scores.map(n=>`<option value="${n}" ${String(e.values[i] ?? '')===String(n)?'selected':''}>${n}</option>`).join('')}</select>` : (f.type==='文本框' || f.type==='单行文本') ? `<input class="student-input" data-st-summary="${i}" maxlength="${Number(f.maxLength)||1000}" value="${esc(e.values[i] || '')}" placeholder="${esc(f.prompt || `请输入${f.name}`)}">` : `<textarea class="student-textarea" data-st-summary="${i}" maxlength="${Number(f.maxLength)||1000}" placeholder="${esc(f.prompt || `请输入${f.name}`)}">${esc(e.values[i] || '')}</textarea>`}</label>`).join('')}${e.error?`<p class="student-summary-error" role="alert">${esc(e.error)}</p>`:''}</div><footer class="student-drawer-footer"><button class="student-button" data-st-action="summary-close">取消</button><button class="student-button primary" data-st-action="summary-save">保存</button></footer></aside>`;
  }

  function settingsDrawer() {
    const settings = state.wizard.settings;
    return `<div class="student-dim" data-st-action="drawer-cancel"></div><aside class="student-drawer" aria-label="计划设置"><header class="student-drawer-head">计划设置<button class="student-drawer-close" data-st-action="drawer-cancel" aria-label="关闭">×</button></header>
      <div class="student-drawer-body"><label class="student-setting-check"><input type="checkbox" data-st-setting="enabled" ${settings.enabled ? 'checked' : ''}/>开启阶段到期提醒</label>
        <div class="student-reminder-line"><span>提前</span><input type="number" min="1" value="${esc(settings.advance)}" data-st-setting="advance" ${settings.enabled ? '' : 'disabled'}/><span>天提醒，每</span><input type="number" min="1" value="${esc(settings.repeat)}" data-st-setting="repeat" ${settings.enabled ? '' : 'disabled'}/><span>天提醒一次</span></div>
        <div class="student-channel-grid">${channelNames.map((name) => `<label class="student-check"><input type="checkbox" data-st-channel="${name}" ${settings.channels.includes(name) ? 'checked' : ''} ${settings.enabled ? '' : 'disabled'}/>${name}</label>`).join('')}</div>
      </div><footer class="student-drawer-footer"><button class="student-button" data-st-action="drawer-cancel">取消</button><button class="student-button primary" data-st-action="drawer-save-settings">确定</button></footer></aside>`;
  }

  function coursePicker() {
    const drawer = state.drawer;
    const query = drawer.query || '';
    const page = drawer.page || 1;
    const visible = page === 1 && drawer.category === '全部' ? data.courses.filter((course) => !query || `${course.name} ${course.code}`.toLowerCase().includes(query.toLowerCase())) : [];
    const categories = data.courseCategories || [];
    return `<div class="student-dim" data-st-action="drawer-cancel"></div><section class="student-course-modal" role="dialog" aria-modal="true" aria-label="添加课程">
      <header class="student-course-head"><span>添加课程</span><button class="student-drawer-close" data-st-action="drawer-cancel" aria-label="关闭">×</button></header>
      <div class="student-course-tabs"><button class="${drawer.tab === '选择课程' ? 'is-active' : ''}" data-st-action="course-tab" data-st-value="选择课程">选择课程</button><button class="${drawer.tab === '推荐课程' ? 'is-active' : ''}" data-st-action="course-tab" data-st-value="推荐课程">推荐课程</button></div>
      ${drawer.tab === '推荐课程' ? `<div class="student-course-recommend">原站推荐课程的内容未采集；为避免用示例课程冒充原站数据，此处不展示虚构推荐项。</div>` : `<div class="student-course-layout"><nav class="student-course-categories" aria-label="课程分类">${categories.map((category) => `<button class="${drawer.category === category ? 'is-active' : ''}" data-st-action="course-category" data-st-value="${esc(category)}">${esc(category)}</button>`).join('')}</nav>
        <div class="student-course-results"><form class="student-course-search" data-st-form="course-search"><input class="student-input" data-st-course-query placeholder="课程名称/课程编号" value="${esc(query)}"/><button class="student-button primary" type="submit">查 询</button></form>
          <div class="student-course-table-scroll"><table class="student-course-table"><thead><tr><th></th><th>课程编号</th><th>课程名称</th><th>讲师</th><th>创建人</th><th>发布日期</th></tr></thead><tbody>${visible.length ? visible.map((course) => `<tr><td><input type="checkbox" data-st-resource="${esc(course.code)}" ${state.selectedResources.has(course.code) ? 'checked' : ''} aria-label="选择 ${esc(course.name)}"/></td><td>${esc(course.code)}</td><td title="${esc(course.name)}">${esc(course.name)}</td><td>${esc(course.teacher)}</td><td title="原站字段值未采集">${esc(course.creator || '--')}</td><td>${esc(course.date)}</td></tr>`).join('') : `<tr><td colspan="6" class="student-course-empty">${drawer.category !== '全部' ? '此分类下的课程记录尚未采集' : query ? '已采集首屏中无匹配课程；原站检索结果未验证' : '此页课程记录尚未采集'}</td></tr>`}</tbody></table></div>
          <div class="student-course-pagination"><span>${!query && drawer.category === '全部' ? `共 ${data.courseTotal} 条` : '查询总数未采集'}</span><button data-st-action="course-page" data-st-value="${Math.max(1,page - 1)}" ${page === 1 ? 'disabled' : ''}>‹</button>${[1,2,3,4,5,6].map((n) => `<button class="${page === n ? 'is-active' : ''}" data-st-action="course-page" data-st-value="${n}">${n}</button>`).join('')}<span>…</span><button data-st-action="course-page" data-st-value="${Math.ceil(data.courseTotal / 10)}">${Math.ceil(data.courseTotal / 10)}</button><button data-st-action="course-page" data-st-value="${Math.min(Math.ceil(data.courseTotal / 10),page + 1)}">›</button><select aria-label="每页条数"><option>10条/页</option></select><span>前往</span><input class="student-course-jump" value="${page}" data-st-action="course-jump" aria-label="跳转页码"/><span>页</span></div>
        </div></div>`}
      <footer class="student-course-footer"><button class="student-button" data-st-action="drawer-cancel">取消</button><button class="student-button primary" data-st-action="resource-add">确定</button></footer>
    </section>`;
  }

  function customResourceDrawer() {
    const d = state.drawer;
    return `<div class="student-dim" data-st-action="drawer-cancel"></div><aside class="student-drawer" role="dialog" aria-modal="true" aria-label="自学任务"><header class="student-drawer-head">${d.resourceIndex === undefined ? '添加' : '编辑'}自学任务<button class="student-drawer-close" data-st-action="drawer-cancel" aria-label="关闭">×</button></header><div class="student-drawer-body"><label class="student-drawer-row"><span><span class="student-action-required">*</span> 任务名称</span><input class="student-input" data-st-custom-resource="name" placeholder="请输入任务名称" value="${esc(d.name || '')}"></label><label class="student-drawer-row"><span>关键行动计划/执行措施</span><textarea class="student-textarea" data-st-custom-resource="instructions" placeholder="请输入关键行动计划/执行措施">${esc(d.instructions || '')}</textarea></label><label class="student-drawer-row"><span>任务时间</span><input class="student-input" type="date" data-st-custom-resource="time" value="${esc(d.time || '')}"></label><label class="student-drawer-row"><span>完成标准</span><textarea class="student-textarea" data-st-custom-resource="standard" placeholder="请输入完成标准">${esc(d.standard || '')}</textarea></label><label class="student-drawer-row"><span>附件</span><input type="file" data-st-custom-resource="attachment"><span>${esc(d.attachment || '未选择文件')}</span></label></div><footer class="student-drawer-footer"><button class="student-button" data-st-action="drawer-cancel">取消</button><button class="student-button primary" data-st-action="custom-resource-add">确定</button></footer></aside>`;
  }

  function otherResourceDrawer() {
    return `<div class="student-dim" data-st-action="drawer-cancel"></div><aside class="student-drawer"><header class="student-drawer-head">${esc(state.drawer.label)}<button class="student-drawer-close" data-st-action="drawer-cancel" aria-label="关闭">×</button></header><div class="student-drawer-body"><div class="student-resource-results">原站${esc(state.drawer.label)}选择器的字段和数据尚未取得可核验记录。</div></div><footer class="student-drawer-footer"><button class="student-button" data-st-action="drawer-cancel">关闭</button></footer></aside>`;
  }

  function mentorDrawer() {
    return `<div class="student-dim" data-st-action="drawer-cancel"></div><aside class="student-drawer"><header class="student-drawer-head">选择导师<button class="student-drawer-close" data-st-action="drawer-cancel">×</button></header><div class="student-drawer-body"><div class="student-search-line"><input class="student-input" placeholder="请输入姓名/工号" data-st-mentor-query/><button class="student-button primary" data-st-action="mentor-search">搜索</button></div><div class="student-resource-results">原站导师列表未取得可核验数据，本地不提供虚构人员</div></div><footer class="student-drawer-footer"><button class="student-button" data-st-action="drawer-cancel">取消</button><button class="student-button primary" data-st-action="mentor-save">确定</button></footer></aside>`;
  }

  function coverDrawer() {
    return `<div class="student-dim" data-st-action="drawer-cancel"></div><aside class="student-drawer"><header class="student-drawer-head">选择封面<button class="student-drawer-close" data-st-action="drawer-cancel">×</button></header><div class="student-drawer-body"><p class="student-drawer-intro">显示原站表单的默认 IDP 封面；原站封面库未取得资源列表。</p><div style="width:316px;max-width:100%">${cover()}</div></div><footer class="student-drawer-footer"><button class="student-button" data-st-action="drawer-cancel">取消</button><button class="student-button primary" data-st-action="cover-confirm">使用此封面</button></footer></aside>`;
  }

  function modalView() {
    if (!state.modal) return '';
    const isExit = state.modal === 'exit';
    return `<div class="student-modal-wrap"><section class="student-modal student-confirm-modal" role="dialog" aria-modal="true"><header class="student-modal-head">${isExit ? '退出新建计划' : '确认删除本地演练记录'}</header><div class="student-modal-body">${isExit ? '未保存内容只在当前页面状态中；确认退出会放弃本地未保存修改。' : '此操作只删除当前浏览器中保存的本地演练记录，不会删除原站数据。'}</div><footer class="student-modal-foot"><button class="student-button" data-st-action="modal-cancel">取消</button><button class="student-button primary" data-st-action="modal-confirm">确认</button></footer></section></div>`;
  }

  function render() {
    if (state.view === 'wizard') root.innerHTML = wizardPage() + drawerView() + modalView() + (state.toast ? `<div class="student-toast">${esc(state.toast)}</div>` : '');
    else if (state.view === 'review') root.innerHTML = reviewPage() + reviewTaskDrawer() + summaryDrawer() + (state.toast ? `<div class="student-toast">${esc(state.toast)}</div>` : '');
    else if (state.view === 'dispatch') { const query = new URLSearchParams({ dispatch: '1', ...(state.dispatchPlan ? { plan: JSON.stringify(state.dispatchPlan) } : {}) }); root.innerHTML = `<iframe class="student-dispatch-frame" title="下发计划" src="index.html?${esc(query.toString())}"></iframe>`; }
    else root.innerHTML = homeShell() + modalView() + (state.toast ? `<div class="student-toast">${esc(state.toast)}</div>` : '');
  }

  function newWizard(plan = null, mode = 'new') {
    const planData = plan || {};
    const defaultReviews = [
      { label: '绩效情况', required: true, multiline: true, max: 1000, placeholder: '请输入绩效情况', value: planData.performance || '' },
      { label: '领导评价', required: false, multiline: false, max: 30, placeholder: '请输入', value: '' },
    ];
    state.wizard = {
      mode, sourcePlan: planData, step: 1, section: 0, phaseSection: 0, abilityViewer:'learner',
      name: planData.name || '', start: (planData.period || '').split(' ~ ')[0] || '', end: (planData.period || '').split(' ~ ')[1] || '',
      description: planData.description || '', situation: planData.situation || '', strengths: planData.strengths || '',
      development: planData.development || '', goal: planData.goal || '',
      competencies: Array.isArray(planData.competencies) ? [...planData.competencies] : [], competencyDetails: structuredClone(planData.competencyDetails || {}),
      selfDevelopment: Array.isArray(planData.selfDevelopment) ? [...planData.selfDevelopment] : [],
      selfDraft: '', selfDraftOpen: false, situationEditing: false,
      reviews: Array.isArray(planData.reviews) && planData.reviews.length
        ? planData.reviews.map((item) => ({ ...item })) : defaultReviews,
      customFields: Array.isArray(planData.customFields) && planData.customFields.length
        ? planData.customFields.map((item) => ({ ...item }))
        : [{ label: '自定义字段', placeholder: '请输入自定义字段', value: '' }],
      phases: Array.isArray(planData.phases) ? planData.phases.map((phase) => ({
        ...phase, editing: false,
        resources: Array.isArray(phase.resources) ? phase.resources.map((resource) => typeof resource === 'object' ? { ...resource } : resource) : [],
      })) : [],
      settings: { enabled: false, advance: '', repeat: '', channels: [], ...(planData.settings || {}), channels: [...(planData.settings?.channels || [])] },
      template: planData.template || null, templateFields: {...(planData.templateFields || {})}, rolePeople: {...(planData.rolePeople || {})}, localCommit: !!planData.localCommit, promiseText: planData.promiseText || '', promiseHTML: planData.promiseHTML || '', promiseDate: planData.promiseDate || '',
    };
    state.drawer = null; state.modal = null; state.calendar = null; state.view = 'wizard'; render();
  }

  function localPlanRecord(status) {
    const wizard = state.wizard;
    const reviews = wizard.reviews.map((item) => ({ ...item }));
    return {
      name: wizard.name.trim(), period: `${wizard.start} ~ ${wizard.end}`,
      creator: '本地测试', status, description: wizard.description, situation: wizard.situation,
      strengths: wizard.strengths, development: wizard.development, goal: wizard.goal,
      selfDevelopment: [...wizard.selfDevelopment], competencies: [...wizard.competencies], competencyDetails: structuredClone(wizard.competencyDetails), reviews,
      customFields: wizard.customFields.map((item) => ({ ...item })),
      performance: reviews.find((item) => item.required)?.value || '',
      phases: wizard.phases.map((phase) => ({
        ...phase, editing: false,
        resources: phase.resources.map((resource) => typeof resource === 'object' ? { ...resource } : resource),
      })),
      settings: { ...wizard.settings, channels: [...wizard.settings.channels] }, template: wizard.template, templateFields: {...wizard.templateFields}, rolePeople: {...wizard.rolePeople}, localCommit: wizard.localCommit, promiseText: wizard.promiseText, promiseHTML: wizard.promiseHTML, promiseDate: wizard.promiseDate, steps: wizard.template?.steps, stageReview: wizard.template?.stageReview || defaultSummary(), planReview: wizard.template?.planReview || defaultSummary(), summaries: wizard.sourcePlan?.summaries || {}, local: true,
    };
  }

  function persistDraft() {
    if (!state.wizard.name.trim()) return notify('请输入计划名称！');
    if (!state.wizard.start || !state.wizard.end) return notify('请完整填写必填内容');
    const plan = localPlanRecord('草稿');
    if (state.wizard.mode === 'edit' && state.wizard.sourcePlan?.local) {
      const idx = state.wizard.sourcePlan.localIndex;
      state.savedPlans[idx] = { ...state.savedPlans[idx], ...plan };
    } else {
      state.savedPlans.unshift(plan);
    }
    localStorage.setItem(storageKey, JSON.stringify(state.savedPlans));
    state.view = 'home'; state.homeTab = 'participating'; state.page = 1; state.wizard = null; state.drawer = null;
    notify('计划已保存到本地浏览器');
  }

  function validForNext() {
    const w = state.wizard;
    if (!w.name.trim()) return notify('请输入计划名称！'), false;
    if (!w.start || !w.end) return notify('请完整填写必填内容'), false;
    if (!w.template) return notify('请选择计划模板'), false;
    const comp=w.template.sections.find(x=>x.kind==='competency' && x.enabled!==false); if(comp?.required && !w.competencies.length) return notify('请标记能力改进项'), false;
    const sections=w.template.sections.filter(x=>x.enabled!==false);
    for (let i=0;i<sections.length;i++) for (let j=0;j<(sections[i].fields||[]).length;j++) { const f=sections[i].fields[j]; if (['custom','career'].includes(sections[i].kind || 'custom') && f.required && !String(w.templateFields[`${i}:${j}`]||'').trim()) return notify(`请填写${f.name}`), false; }
    if (comp && !comp.hideScores && comp.scoreRequired) for (const name of w.competencies) { const details=w.competencyDetails[name] || {}; if (details.score === undefined || details.score === '' || !String(details.reason || '').trim()) return notify(`请填写${name}的分数和打分理由`), false; }
    if (comp) for (const name of w.competencies) for (const [j,f] of (comp.fields || []).entries()) if (f.visible !== false && f.required && !String(w.competencyDetails[name]?.[`field:${j}`] || '').trim()) return notify(`请填写${name}的${f.name}`), false;
    const roles=(w.template.roles||[]).filter(r=>r.name!=='学员'); if(roles.some((r,i)=>r.required && !rolePeople(r,i).length)) return notify('请完善必填的辅导角色'), false;
    return true;
  }

  function startNext() {
    if (state.wizard.step === 1) {
      if (!validForNext()) return;
      if (state.wizard.template.sections?.some(x=>x.kind==='competency' && x.autoActionName) && !state.wizard.phases.length) state.wizard.phases=state.wizard.competencies.map(name=>({name,actionType:'',start:'',end:'',resources:[]}));
      if (state.wizard.template.steps?.action === false) { if(state.wizard.template.steps?.commitment === false) return saveWithCommit(); state.wizard.step=3; } else state.wizard.step = 2; state.wizard.section = 0; render(); return;
    }
    if (state.wizard.step === 2) {
      if (!state.wizard.phases.length) {
        return notify('请添加行动计划！');
      }
      if (state.wizard.phases.some((phase) => !phase.name.trim())) return notify('请输入行动计划名称！');
      const config = state.wizard.template?.action?.form || {};
      const customActions = config.actionFields || [{key:'actionType',visible:config.typeVisible,required:config.typeRequired,name:config.typeName,type:'下拉选择'}];
      for (const [i, field] of customActions.entries()) { const key=field.key || (i===0?'actionType':`customAction${i}`); if(field.visible !== false && field.required && state.wizard.phases.some(phase=>!String(phase[key] || '').trim())) return notify(`请${field.type==='下拉选择'?'选择':'填写'}${field.name || '自定义字段'}！`); }
      if (config.competencyVisible === true && config.competencyRequired && state.wizard.phases.some(phase => !(phase.competencies || []).length)) return notify('请选择关联能力项！');
      if (state.wizard.template.steps?.commitment === false) return saveWithCommit(); state.wizard.step = 3; render();
    }
  }

  function saveWithCommit() {
    if (state.wizard.template?.steps?.commitment !== false && state.wizard.template?.commitment?.required !== false && !state.wizard.localCommit) return;
    if (!validForNext()) return;
    const record = localPlanRecord('进行中');
    if (state.wizard.mode === 'edit' && state.wizard.sourcePlan?.local) state.savedPlans[state.wizard.sourcePlan.localIndex]=record; else state.savedPlans.unshift(record); localStorage.setItem(storageKey, JSON.stringify(state.savedPlans));
    state.view = 'home'; state.homeTab = 'participating'; state.page = 1; state.wizard = null; state.drawer = null;
    notify('计划已创建');
  }

  function visiblePlan(index) {
    const plans = filteredParticipating().slice((state.page - 1) * data.participatingPageSize, state.page * data.participatingPageSize);
    return plans[index] || null;
  }

  root.addEventListener('mousedown', event => { if(event.target.closest('[data-st-action="promise-format"]')) event.preventDefault(); });

  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-st-action]');
    if (!target) return;
    const action = target.dataset.stAction;
    const index = Number(target.dataset.stIndex || 0);
    const value = target.dataset.stValue;
    if (action === 'home-tab') { state.homeTab = value; state.page = 1; state.selectedAssist.clear(); state.menu = null; render(); }
    else if (action === 'promise-option') { state.wizard.promiseText = [state.wizard.promiseText, target.textContent.trim()].filter(Boolean).join('\n'); state.wizard.promiseHTML=esc(state.wizard.promiseText).replace(/\n/g,'<br>'); render(); }
    else if (action === 'promise-sign') { if(!state.wizard.promiseText.trim()) return notify('请填写承诺内容'); state.wizard.localCommit=true; state.wizard.promiseDate=new Date().toLocaleDateString('sv-SE'); render(); }
    else if (action === 'promise-format') { document.execCommand(value, false); const editor=root.querySelector('[data-st-promise]'); if(editor) { state.wizard.promiseText=editor.innerText; state.wizard.promiseHTML=safePromiseHTML(editor.innerHTML); } }
    else if (action === 'role-search-open') { openRoleSearch(index); }
    else if (action === 'role-search-submit') { roleSearch.query=root.querySelector('[data-role-search-query]').value; root.querySelector('.student-role-search-results').innerHTML=roleSearchResults(); }
    else if (action === 'role-search-cancel') { root.querySelector('[data-role-search-modal]')?.remove(); roleSearch=null; }
    else if (action === 'role-search-confirm') { const roleIndex=roleSearch.index; state.wizard.rolePeople[roleIndex]=[...roleSearch.selected]; root.querySelector('[data-role-search-modal]')?.remove(); roleSearch=null; refreshPersonPanel(roleIndex); }
    else if (action === 'role-pick') { state.wizard.rolePeople[index]='张明远'; render(); }
    else if (action === 'role-remove-person') { const role=(state.wizard.template.roles || []).filter(r=>r.name!=='学员')[index]; const people=rolePeople(role,index); people.splice(Number(target.dataset.stSubindex),1); state.wizard.rolePeople[index]=people; refreshPersonPanel(index); }
    else if (action === 'category') { state.category = value; state.page = 1; state.menu = null; render(); }
    else if (action === 'page') { state.page = Number(value); state.menu = null; state.selectedAssist.clear(); render(); }
    else if (action === 'new-plan') newWizard();
    else if (action === 'enter-running') { state.reviewPlan=visiblePlan(index); state.reviewTab='task'; state.reviewCollapsed.clear(); state.view='review'; state.menu=null; render(); }
    else if (action === 'edit-plan') { const plan = visiblePlan(index); if (plan) newWizard(plan, 'edit'); }
    else if (action === 'review' || action === 'view-plan') { state.reviewPlan = visiblePlan(index); state.reviewTab = action === 'review' ? 'report' : 'info'; state.reviewSection = 0; state.reviewCollapsed.clear(); state.view = 'review'; state.menu = null; render(); }
    else if (action === 'close-review') { if (embeddedMonitor) { parent.postMessage({ type: 'idp-close-monitor' }, location.origin); return; } state.view = 'home'; state.reviewPlan = null; state.reviewTask = null; state.summaryEditor = null; render(); }
    else if (action === 'review-tab') { state.reviewTab = value; render(); }
    else if (action === 'review-section' || action === 'review-collapse') { const scrollTop = root.querySelector('.student-review-body').scrollTop; if (action === 'review-section') state.reviewSection = index; else state.reviewCollapsed.has(index) ? state.reviewCollapsed.delete(index) : state.reviewCollapsed.add(index); render(); root.querySelector('.student-review-body').scrollTop = scrollTop; }
    else if (action === 'review-task' || action === 'review-task-close' || action === 'review-task-tab') { const scrollTop = root.querySelector('.student-review-body').scrollTop; if (action === 'review-task') state.reviewTask = { phaseIndex: index, itemIndex: Number(value), tab: 'experience' }; else if (action === 'review-task-tab') state.reviewTask.tab = value; else state.reviewTask = null; render(); root.querySelector('.student-review-body').scrollTop = scrollTop; }
    else if (action === 'summary-open') { const key=value==='plan'?'plan':`stage-${index}`; state.reviewPlan.stageReview ||= defaultSummary(); state.reviewPlan.planReview ||= defaultSummary(); state.summaryEditor={key,values:{...(state.reviewPlan.summaries?.[key] || {})},error:''}; render(); }
    else if (action === 'summary-close') { state.summaryEditor=null; render(); }
    else if (action === 'summary-save') { const editor=state.summaryEditor, config=state.reviewPlan[editor.key==='plan'?'planReview':'stageReview']; const missing=config.fields.find((f,i)=>f.visible!==false && f.required && !String(editor.values[i] ?? '').trim()); if(missing){editor.error=`请填写${missing.name}`;render();return;} state.reviewPlan.summaries ||= {}; state.reviewPlan.summaries[editor.key]={...editor.values}; if(state.reviewPlan.local){state.savedPlans[state.reviewPlan.localIndex].summaries=state.reviewPlan.summaries;localStorage.setItem(storageKey,JSON.stringify(state.savedPlans));} else {runningExample=state.reviewPlan;localStorage.setItem(runningExampleKey,JSON.stringify(runningExample));} state.summaryEditor=null; notify('总结已保存在本地'); }
    else if (action === 'review-export') notify('本地预览暂不支持导出报告');
    else if (action === 'card-menu') { state.menu = state.menu === `card-${index}` ? null : `card-${index}`; render(); }
    else if (action === 'wizard-back') { state.wizard.step = state.wizard.step===3 && state.wizard.template?.steps?.action===false ? 1 : Math.max(1, state.wizard.step - 1); render(); }
    else if (action === 'wizard-next') startNext();
    else if (action === 'step') { const requested = Number(value); if (requested <= state.wizard.step) { state.wizard.step = requested; render(); } }
    else if (action === 'section') { state.wizard.section = index; render(); requestAnimationFrame(() => document.querySelector(`#student-section-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }
    else if (action === 'phase-nav') { state.wizard.phaseSection = index; render(); requestAnimationFrame(() => document.querySelector(`#student-stage-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }
    else if (action === 'exit-wizard') { state.modal = 'exit'; render(); }
    else if (action === 'modal-cancel') { state.modal = null; render(); }
    else if (action === 'modal-confirm') { const modal = state.modal; state.modal = null; if (state.view === 'wizard') { state.view = 'home'; state.wizard = null; state.drawer = null; } else if (modal === 'assist-delete') { const i = data.assisting.indexOf(state.assistDeleteRow); if (i >= 0) data.assisting.splice(i, 1); localStorage.setItem(assistStorageKey, JSON.stringify(data.assisting.filter((item) => item.local))); state.assistDeleteRow = null; } else { state.savedPlans.splice(Number(state.deleteIndex), 1); localStorage.setItem(storageKey, JSON.stringify(state.savedPlans)); } render(); }
    else if (action === 'save-draft') persistDraft();
    else if (action === 'finish-local') saveWithCommit();
    else if (action === 'open-settings') { state.drawer = { type: 'settings' }; render(); }
    else if (action === 'drawer-cancel') { state.drawer = null; state.selectedResources.clear(); render(); }
    else if (action === 'drawer-save-settings') { state.drawer = null; notify('计划提醒设置仅保存在本地演练状态'); }
    else if (action === 'add-stage') { state.wizard.phases.push({ name: '', actionType: '', start: '', end: '', resources: [] }); render(); }
    else if (action === 'remove-stage') { state.wizard.phases.splice(index, 1); state.wizard.phaseSection = Math.min(state.wizard.phaseSection, Math.max(0, state.wizard.phases.length - 1)); render(); }
    else if (action === 'toggle-stage') { state.wizard.phases[index].collapsed = !state.wizard.phases[index].collapsed; render(); }
    else if (action === 'edit-stage') { state.wizard.phases[index].editing = !state.wizard.phases[index].editing; render(); if (state.wizard.phases[index].editing) root.querySelector(`[data-st-phase="name"][data-st-index="${index}"]`)?.focus(); }
    else if (action === 'open-resource-menu') { state.menu = state.menu === `resource-${index}` ? null : `resource-${index}`; render(); }
    else if (action === 'resource-type') {
      state.selectedResources.clear(); state.menu = null;
      if (value === 'course') state.drawer = { type: 'coursePicker', phaseIndex: index, query: '', page: 1, tab: '选择课程', category: '全部' };
      else if (value === 'custom') state.drawer = { type: 'customResource', phaseIndex: index, name: '', instructions: '', time: '', standard: '', attachment: '' };
      else state.drawer = { type: 'otherResource', phaseIndex: index, label: value === 'material' ? '资料' : '直播' };
      render();
    }
    else if (action === 'edit-resource') { const ri = Number(target.dataset.stSubindex); state.drawer = { type: 'customResource', phaseIndex: index, resourceIndex: ri, ...state.wizard.phases[index].resources[ri] }; render(); }
    else if (action === 'course-tab') { state.drawer.tab = value; render(); }
    else if (action === 'course-category') { state.drawer.category = value; render(); }
    else if (action === 'course-page') { state.drawer.page = Number(value); render(); }
    else if (action === 'course-jump') { /* handled on change */ }
    else if (action === 'resource-add') {
      const phase = state.wizard.phases[state.drawer?.phaseIndex ?? 0];
      if (phase && state.selectedResources.size) {
        const selected = data.courses.filter((course) => state.selectedResources.has(course.code)).map((course) => ({ type: '课程', name: course.name, code: course.code }));
        phase.resources.push(...selected.filter((resource) => !phase.resources.some((existing) => existing.code === resource.code)));
      }
      state.selectedResources.clear(); state.drawer = null; render();
    }
    else if (action === 'custom-resource-add') {
      const phase = state.wizard.phases[state.drawer?.phaseIndex ?? 0];
      const name = state.drawer.name.trim();
      if (!name) return notify('请输入任务名称');
      if (phase) { const { instructions, time, standard, attachment, resourceIndex } = state.drawer; const item = { type: '自学', name, instructions, time, standard, attachment }; if (resourceIndex === undefined) phase.resources.push(item); else phase.resources[resourceIndex] = item; }
      state.drawer = null; render();
    }
    else if (action === 'remove-resource') { state.wizard.phases[index]?.resources.splice(Number(target.dataset.stSubindex), 1); render(); }
    else if (action === 'ai-plan') notify('AI规划涉及原站服务，本地复刻未调用外部生成');
    else if (action === 'add-situation') { state.wizard.situationEditing = true; renderKeepingWizardPosition(); }
    else if (action === 'save-situation') { state.wizard.situationEditing = false; renderKeepingWizardPosition(); }
    else if (action === 'add-self-development') { state.wizard.selfDraftOpen = true; render(); }
    else if (action === 'save-self-development') { if (state.wizard.selfDraft.trim()) state.wizard.selfDevelopment.push(state.wizard.selfDraft.trim()); state.wizard.selfDraft = ''; state.wizard.selfDraftOpen = false; render(); }
    else if (action === 'remove-self-development') { state.wizard.selfDevelopment.splice(index, 1); render(); }
    else if (action === 'add-review') { state.wizard.reviews.push({ label: '领导评价', required: false, multiline: true, max: 1000, placeholder: '请输入领导评价', value: '' }); render(); }
    else if (action === 'remove-review') { if (!state.wizard.reviews[index].required) state.wizard.reviews.splice(index, 1); render(); }
    else if (action === 'add-custom') { state.wizard.customFields.push({ label: '自定义字段', placeholder: '请输入自定义字段', value: '' }); render(); }
    else if (action === 'remove-custom') { state.wizard.customFields.splice(index, 1); render(); }
    else if (action === 'competency-toggle') { const scrollTop = root.querySelector('.student-wizard-body').scrollTop; const selected = state.wizard.competencies; const i = selected.indexOf(value); i < 0 ? selected.push(value) : selected.splice(i, 1); render(); root.querySelector('.student-wizard-body').scrollTop = scrollTop; }
    else if (action === 'calendar-open') {
      if (state.calendar === value) state.calendar = null;
      else { state.calendar = value; const selected = state.wizard[value]; const date = selected ? new Date(`${selected}T00:00:00`) : new Date(); state.calendarMonth = new Date(date.getFullYear(), date.getMonth(), 1); }
      render();
    }
    else if (action === 'calendar-shift') { state.calendarMonth = new Date(state.calendarMonth.getFullYear(), state.calendarMonth.getMonth() + Number(value), 1); render(); }
    else if (action === 'calendar-day') {
      if (state.calendar === 'start') { state.wizard.start = value; if (state.wizard.end && state.wizard.end < value) state.wizard.end = ''; }
      else { if (state.wizard.start && value < state.wizard.start) return notify('结束日期不能早于开始日期'); state.wizard.end = value; }
      state.calendar = null; render();
    }
    else if (action === 'upload-cover') {
      const upload = document.createElement('input'); upload.type = 'file'; upload.accept = 'image/*'; upload.hidden = true;
      upload.addEventListener('change', () => { const file = upload.files?.[0]; if (file) notify(`本地已选封面：${file.name}`); upload.remove(); }, { once: true });
      root.appendChild(upload); upload.click();
    }
    else if (action === 'choose-cover') { state.drawer = { type: 'cover' }; render(); }
    else if (action === 'cover-confirm') { state.drawer = null; notify('已在本地预览中使用原站默认封面'); }
    else if (action === 'add-mentor') { state.drawer = { type: 'mentor' }; render(); }
    else if (action === 'mentor-search') notify('导师名单未取得源站数据，未选择人员');
    else if (action === 'mentor-save') { state.drawer = null; notify('未选择导师，未保存人员变更'); }
    else if (action === 'assist-reset') { event.preventDefault(); state.assistQuery = { name: '', student: '', status: '全部', start: '', end: '' }; state.page = 1; render(); }
    else if (action === 'assist-dispatch') { state.dispatchPlan = null; state.view = 'dispatch'; render(); }
    else if (action === 'assist-remind') notify('本地预览不会发送催促通知');
    else if (action === 'assist-report') { const row = assistVisibleRows().slice((state.page - 1) * data.assistingPageSize, state.page * data.assistingPageSize)[index]; if (row) { state.reviewPlan = { ...row, learner: row.student }; state.reviewTab = 'report'; state.reviewSection = 0; state.reviewCollapsed.clear(); state.view = 'review'; render(); } }
    else if (action === 'assist-edit' || action === 'assist-delete') { const row = assistVisibleRows().slice((state.page - 1) * data.assistingPageSize, state.page * data.assistingPageSize)[index]; if (!row?.local) return notify('此原站记录的编辑详情尚未采集'); if (action === 'assist-edit') { state.dispatchPlan = row; state.view = 'dispatch'; } else { state.assistDeleteRow = row; state.modal = 'assist-delete'; } render(); }
    else if (action === 'jump-page') { /* handled on change */ }
  });

  root.addEventListener('input', (event) => {
    const el = event.target;
    if (el.hasAttribute('data-st-promise')) { state.wizard.promiseText=el.innerText; state.wizard.promiseHTML=safePromiseHTML(el.innerHTML); const count=root.querySelector('.student-promise-count span'); if(count) count.textContent=`${state.wizard.promiseText.length} 字`; }
    if (el.dataset.stAbility !== undefined) { const details=state.wizard.competencyDetails[el.dataset.stAbility] ||= {}; const person=el.dataset.stAbilityPerson; const values=person && person!=='learner' ? ((details.roles ||= {})[person] ||= {}) : details; values[el.dataset.stAbilityKey]=el.value; }
    if (el.dataset.stTemplateField !== undefined) state.wizard.templateFields[el.dataset.stTemplateField]=el.value;
    if (el.dataset.stSummary !== undefined && state.summaryEditor) { state.summaryEditor.values[el.dataset.stSummary]=el.value; state.summaryEditor.error=''; }
    if (el.dataset.stInput === 'nameFilter') { state.nameFilter = el.value; state.page = 1; render(); const field = root.querySelector('[data-st-input="nameFilter"]'); field?.focus(); field?.setSelectionRange(el.value.length, el.value.length); }
    if (el.dataset.stWizard && el.type !== 'checkbox') {
      state.wizard[el.dataset.stWizard] = el.value;
      const count = el.closest('.student-counter-wrap')?.querySelector('.student-counter');
      if (count) count.textContent = `${el.value.length}/${el.maxLength}`;
    }
    if (el.dataset.stReview !== undefined) {
      const item = state.wizard.reviews[Number(el.dataset.stReview)]; item.value = el.value;
      const count = el.closest('.student-counter-wrap')?.querySelector('.student-counter'); if (count) count.textContent = `${el.value.length}/${item.max}`;
    }
    if (el.dataset.stCustom !== undefined) {
      const item = state.wizard.customFields[Number(el.dataset.stCustom)]; item.value = el.value;
      const count = el.closest('.student-counter-wrap')?.querySelector('.student-counter'); if (count) count.textContent = `${el.value.length}/1000`;
    }
    if (el.dataset.stPhase) state.wizard.phases[Number(el.dataset.stIndex)][el.dataset.stPhase] = el.value;
    if (el.dataset.stDrawerQuery) state.drawer.query = el.value;
    if (el.dataset.stCourseQuery !== undefined) state.drawer.query = el.value;
    if (el.dataset.stCustomResource !== undefined) state.drawer[el.dataset.stCustomResource || 'name'] = el.type === 'file' ? (el.files[0]?.name || '') : el.value;
  });

  root.addEventListener('change', (event) => {
    const el = event.target;
    if (el.hasAttribute('data-ability-viewer')) { state.wizard.abilityViewer=el.value; render(); return; }
    if (el.dataset.roleSearchPerson !== undefined && roleSearch) { const name=el.dataset.roleSearchPerson; if(el.checked && !roleSearch.selected.includes(name)) roleSearch.selected.push(name); else if(!el.checked) roleSearch.selected=roleSearch.selected.filter(item=>item!==name); return; }
    if (el.dataset.stAbility !== undefined) { const details=state.wizard.competencyDetails[el.dataset.stAbility] ||= {}; const person=el.dataset.stAbilityPerson; const values=person && person!=='learner' ? ((details.roles ||= {})[person] ||= {}) : details; values[el.dataset.stAbilityKey]=el.value; return; }
    if (el.dataset.stPhaseCompetency !== undefined) { const phase=state.wizard.phases[Number(el.dataset.stIndex)]; phase.competencies ||= []; if(el.checked && !phase.competencies.includes(el.dataset.stPhaseCompetency)) phase.competencies.push(el.dataset.stPhaseCompetency); else if(!el.checked) phase.competencies=phase.competencies.filter(name=>name!==el.dataset.stPhaseCompetency); return; }
    if (el.dataset.stRole !== undefined) { const index=Number(el.dataset.stRole), role=(state.wizard.template.roles || []).filter(r=>r.name!=='学员')[index], people=rolePeople(role,index); if(el.value && !people.includes(el.value)) people.push(el.value); state.wizard.rolePeople[index]=people; refreshPersonPanel(index); return; }
    if (el.dataset.stTemplate !== undefined) { const selected = availableTemplates().find(t=>t.id===el.value); state.wizard.template=selected ? structuredClone(selected) : null; state.wizard.rolePeople={}; state.wizard.templateFields={}; state.wizard.section=0; render(); return; }
    if (el.dataset.stWizard === 'start' || el.dataset.stWizard === 'end') { state.wizard[el.dataset.stWizard]=el.value; return; }
    if (el.dataset.stWizard === 'localCommit') { state.wizard.localCommit = el.checked; render(); }
    if (el.dataset.stSetting === 'enabled') { state.wizard.settings.enabled = el.checked; render(); }
    if (el.dataset.stSetting === 'advance' || el.dataset.stSetting === 'repeat') state.wizard.settings[el.dataset.stSetting] = el.value;
    if (el.dataset.stChannel) {
      const channels = state.wizard.settings.channels;
      if (el.checked && !channels.includes(el.dataset.stChannel)) channels.push(el.dataset.stChannel);
      if (!el.checked) state.wizard.settings.channels = channels.filter((item) => item !== el.dataset.stChannel);
    }
    if (el.dataset.stResource) {
      if (el.checked) state.selectedResources.add(el.dataset.stResource);
      else state.selectedResources.delete(el.dataset.stResource);
    }
    if (el.dataset.stPhase) state.wizard.phases[Number(el.dataset.stIndex)][el.dataset.stPhase] = el.value;
    if (el.dataset.stAction === 'assist-select') {
      const index = Number(el.dataset.stIndex);
      if (el.checked) state.selectedAssist.add(index); else state.selectedAssist.delete(index);
      render();
    }
    if (el.dataset.stAction === 'assist-select-all') {
      if (el.checked) assistVisibleRows().slice((state.page - 1) * data.assistingPageSize, state.page * data.assistingPageSize).forEach((_, i) => state.selectedAssist.add(i));
      else state.selectedAssist.clear();
      render();
    }
    if (el.dataset.stQuery) state.assistQuery[el.dataset.stQuery] = el.value;
  });

  root.addEventListener('submit', (event) => {
    if (event.target.dataset.stForm === 'assist') { event.preventDefault(); state.page = 1; state.selectedAssist.clear(); render(); }
    if (event.target.dataset.stForm === 'course-search') { event.preventDefault(); state.drawer.page = 1; render(); }
  });

  root.addEventListener('change', (event) => {
    if (event.target.matches('.student-jump')) { const value = Math.max(1, Number(event.target.value) || 1); const count = state.homeTab === 'participating' ? Math.max(1, Math.ceil(filteredParticipating().length / data.participatingPageSize)) : Math.max(1, Math.ceil(data.assistingTotal / data.assistingPageSize)); state.page = Math.min(count, value); render(); }
    if (event.target.matches('.student-course-jump')) { const value = Math.max(1, Number(event.target.value) || 1); state.drawer.page = Math.min(Math.ceil(data.courseTotal / 10), value); render(); }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (roleSearch) { const index=roleSearch.index; root.querySelector('[data-role-search-modal]')?.remove(); roleSearch=null; root.querySelector(`[data-st-action="role-search-open"][data-st-index="${index}"]`)?.focus({preventScroll:true}); }
      else if (state.drawer) { state.drawer = null; render(); }
      else if (state.modal) { state.modal = null; render(); }
    }
  });

  window.addEventListener('message', (event) => {
    if (event.origin !== location.origin || event.source !== root.querySelector('.student-dispatch-frame')?.contentWindow) return;
    if (event.data?.type === 'idp-save-dispatch') { const plan = { ...event.data.plan, local: true }; const index = data.assisting.indexOf(state.dispatchPlan); if (index >= 0) data.assisting.splice(index, 1, plan); else data.assisting.unshift(plan); localStorage.setItem(assistStorageKey, JSON.stringify(data.assisting.filter((item) => item.local))); state.dispatchPlan = null; state.page = 1; state.view = 'home'; notify('计划已保存到本地预览'); }
    else if (event.data?.type === 'idp-close-dispatch') { state.view = 'home'; render(); }
  });

  if (embeddedMonitor) {
    const name = monitorParams.get('name') || '';
    const known = data.participating.find((item) => item.name === name);
    state.reviewPlan = known ? { ...known, learner: monitorParams.get('learner') || '测评管理', status: monitorParams.get('status') || known.status } : { name, learner: monitorParams.get('learner') || '', period: monitorParams.get('period') || '', status: monitorParams.get('status') || '' };
    if (name === '客户需求分析能力提升计划') state.reviewPlan.performance = '已完成需求分析与沟通实践。';
    state.reviewTab = state.reviewPlan.status === '已结束' ? 'report' : 'info';
    state.view = 'review';
  }
  render();
})();
