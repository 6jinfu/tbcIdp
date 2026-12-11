(() => {
  'use strict';

  const app = document.querySelector('#app');
  const source = window.IDP_DATA;
  const embeddedDispatch = new URLSearchParams(location.search).get('dispatch') === '1';
  const testAccounts = [
    { label: '张明远（zhangmingyuan, TDL）', name: '张明远', employeeId: 'zhangmingyuan', department: 'TDL', position: '产品经理时代光华' },
    { label: '测试账号（20221105, 时代光华）', name: '测试账号', employeeId: '20221105', department: '时代光华', position: '暂未设置' },
    { label: '测试账号01（aigc202504, 合作伙伴）', name: '测试账号01', employeeId: 'aigc202504', department: '合作伙伴', position: '暂未设置' },
    { label: 'testAccess（testAccess,产品运营部）', name: 'testAccess', employeeId: 'testAccess', department: '时代光华.本部.总部.研发板块.研发中心.产品运营部', position: '暂未设置' },
  ];

  const state = {
    view: 'list',
    tab: 'plan',
    settingsSection: 'templates',
    filters: { name: '', learner: '', status: [], start: '', end: '' },
    statusOpen: false,
    stats: {
      period: '近一年',
      periodOpen: false,
      statusOpen: false,
      filters: { keyword: '', mentor: '', status: '全部', start: '', end: '' },
      page: 1,
      activePoint: null,
    },
    selected: new Set(),
    page: 1,
    toast: '',
    batch: null,
    modal: null,
    moduleEditor: null,
    detailTab: 'info',
    detailPlan: null,
    collapsed: new Set(),
    editor: { mode: 'new', editIndex: null, person: null, pending: null, search: '', name: '', start: '', end: '', description: '', calendar: false },
    settings: {
      audit: false, mustMentor: false, mustCommit: true, prompt: false, selfComplete: true,
      uploadCover: true, competency: true, mentorEdit: false,
      modules: source.systemSettings.informationModules.map((item) => ({ ...item })),
      notices: {},
    },
  };

  source.systemSettings.notificationEvents.forEach((event, index) => {
    state.settings.notices[event] = {};
    source.systemSettings.notificationChannels.forEach((channel) => {
      state.settings.notices[event][channel] = index < 6
        ? ['邮件通知', '站内信', '企业学习门户'].includes(channel)
        : index === 7 && ['邮件通知', '站内信'].includes(channel);
    });
  });

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const button = (label, action, options = {}) => {
    const cls = ['btn'];
    if (options.primary) cls.push('primary');
    if (options.danger) cls.push('danger-lite');
    if (options.text) cls.push('text');
    if (options.textDanger) cls.push('text', 'danger');
    return `<button class="${cls.join(' ')}" data-action="${action}"${options.payload !== undefined ? ` data-payload="${esc(options.payload)}"` : ''}${options.disabled ? ' disabled' : ''}>${esc(label)}</button>`;
  };
  const check = (checked, action, payload = '', indeterminate = false) => `<label class="check${indeterminate ? ' is-indeterminate' : ''}"><input type="checkbox" ${checked ? 'checked' : ''} data-action="${action}"${payload !== '' ? ` data-payload="${esc(payload)}"` : ''}/><span></span></label>`;

  function coverArt(variant = 'standard') {
    return `<img class="cover-art" src="assets/${variant === 'edit' ? 'default-plan.png' : 'cover10.png'}" alt="计划封面">`;
  }

  function outer(content) {
    return `<div class="outer-shell"><main class="content-stage">${content}</main>${state.batch ? batchDrawer() : ''}${state.toast ? `<div class="toast">${esc(state.toast)}</div>` : ''}${modal()}</div>`;
  }

  function tabs(active) {
    return `<div class="tabs">
      <button class="tab ${active === 'plan' ? 'is-active' : ''}" data-action="tab" data-payload="plan">计划列表</button>
      <button class="tab ${active === 'stats' ? 'is-active' : ''}" data-action="tab" data-payload="stats">数据统计</button>
      <button class="tab ${active === 'dashboard' ? 'is-active' : ''}" data-action="tab" data-payload="dashboard">数据看板</button>
      <button class="tab ${active === 'settings' ? 'is-active' : ''}" data-action="tab" data-payload="settings">系统设置</button>
    </div>`;
  }

  function input(label, key, placeholder = '请输入') {
    return `<div class="filter-item"><label>${label}:</label><input class="field" data-filter="${key}" value="${esc(state.filters[key] || '')}" placeholder="${placeholder}"/></div>`;
  }

  function dates(filter = true) {
    const prefix = filter ? 'filter' : 'editor';
    const dataName = filter ? 'data-filter' : 'data-editor';
    const start = filter ? state.filters.start : state.editor.start;
    const end = filter ? state.filters.end : state.editor.end;
    return `<div class="date-range"><span class="calendar">◷</span><input ${dataName}="start" value="${esc(start)}" placeholder="开始日期"/><span class="dash">${filter ? '-' : '~'}</span><input ${dataName}="end" value="${esc(end)}" placeholder="结束日期"/></div>`;
  }

  function statusPicker() {
    const choices = ['草稿','进行中','已结束','审核中'];
    const selected = state.filters.status;
    const label = selected.length ? selected.join('、') : '全部';
    return `<div class="filter-item"><label>状态:</label><div class="select-wrap ${state.statusOpen ? 'is-open' : ''}">
      <button class="select-field status-multi-value" data-action="status-toggle" aria-expanded="${state.statusOpen}" title="${esc(label)}">${esc(label)}</button><span class="select-arrow">⌄</span>
      ${state.statusOpen ? `<div class="select-menu status-multi-menu">${['全部',...choices].map((choice) => { const checked = choice === '全部' ? !selected.length : selected.includes(choice); return `<button class="select-option status-multi-option ${checked ? 'is-selected' : ''}" role="checkbox" aria-checked="${checked}" data-action="status-choose" data-payload="${choice}"><span class="status-multi-check" aria-hidden="true">${checked ? '✓' : ''}</span>${choice}</button>`; }).join('')}</div>` : ''}
    </div></div>`;
  }

  function plannedRows() {
    return source.plans.filter((item) => {
      return (!state.filters.name || item.name.includes(state.filters.name))
        && (!state.filters.learner || item.learner.includes(state.filters.learner))
        && (!state.filters.start || item.period.split(' ~ ')[1] >= state.filters.start)
        && (!state.filters.end || item.period.split(' ~ ')[0] <= state.filters.end)
        && (!state.filters.status.length || state.filters.status.includes(item.status));
    });
  }

  function currentPageRows() {
    const start = (state.page - 1) * 10;
    return plannedRows().slice(start, start + 10);
  }

  function emptyRow(span = 12, message = '暂无数据') {
    return `<tr><td colspan="${span}"><div class="empty-block"><img class="empty-mascot-image" src="assets/no-data.png" alt=""><span class="empty-text">${esc(message)}</span></div></td></tr>`;
  }

  function planRows(rows) {
    if (!rows.length) return emptyRow(12, state.page > 2 ? '此页记录尚未采集' : '暂无数据');
    return rows.map((row, index) => `<tr class="${state.selected.has(index) ? 'is-selected' : ''}">
      <td>${check(state.selected.has(index), 'row-select', index)}</td>
      <td><span class="row-name" title="${esc(row.name)}">${esc(row.name)}</span></td><td>${esc(row.learner)}</td><td>${esc(row.employeeId)}</td><td>${esc(row.department)}</td><td>${esc(row.position)}</td><td>${esc(row.mentor)}</td><td>${esc(row.period)}</td><td>${esc(row.createdAt)}</td><td>${esc(row.creator)}</td><td>${esc(row.status)}</td>
      <td><div class="table-actions">${row.editable ? button('编辑计划', 'edit-plan', { text: true, payload: index }) : ''}${button('监控计划', 'monitor', { text: true, payload: index })}${button('删除计划', 'delete', { textDanger: true, payload: index })}</div></td>
    </tr>`).join('');
  }

  function pagination() {
    return `<div class="pagination">
      <button class="page-btn" data-action="page" data-payload="${Math.max(1, state.page - 1)}" ${state.page === 1 ? 'disabled' : ''}>‹</button>
      ${[1,2,3,4,5,6].map((number) => `<button class="page-btn ${state.page === number ? 'is-active' : ''}" data-action="page" data-payload="${number}">${number}</button>`).join('')}
      <span class="page-ellipsis">…</span><button class="page-btn" data-action="page" data-payload="28">28</button><button class="page-btn" data-action="page" data-payload="${Math.min(28,state.page + 1)}">›</button>
      <select class="pager-select"><option>10条/页</option></select><span>前往</span><input class="page-input" value="${state.page}"/><span>页</span>
    </div>`;
  }

  function listPage() {
    const rows = currentPageRows();
    const all = rows.length > 0 && rows.every((_, index) => state.selected.has(index));
    return `<div class="view admin-view">${tabs('plan')}<div class="page-pad">
      <section class="filter-panel">${input('计划名称','name')}${input('学员','learner')}<div class="filter-item"><label>计划期限:</label>${dates()}</div>${statusPicker()}<div class="filter-actions">${button('查询','query',{primary:true})}${button('重置','reset')}</div></section>
      <div class="tool-row"><div class="dispatch-trigger">${button('下发计划','new-plan',{primary:true})}${button('批量下发','batch-open')}</div>${button('批量删除','batch-delete',{danger:true})}${button('导出报告','export',{primary:true})}</div>
      <div class="table-frame"><table class="data-table"><thead><tr><th class="col-check">${check(all,'all-select','', state.selected.size > 0 && !all)}</th><th class="col-name">计划名称</th><th class="col-person">学员</th><th class="col-id">学员工号</th><th class="col-dep">部门</th><th class="col-role">岗位</th><th class="col-mentor">导师</th><th class="col-period">计划期限</th><th class="col-date">创建时间</th><th class="col-creator">创建人</th><th class="col-status">状态</th><th class="col-actions">操作</th></tr></thead><tbody>${planRows(rows)}</tbody></table></div>${pagination()}</div></div>`;
  }

  function dashboardPage() {
    const plans = source.plans;
    const total = plans.length;
    const people = new Set(plans.map(plan => String(plan.employeeId || '').trim()).filter(id => id && id !== '--')).size;
    const counts = plans.reduce((result, plan) => {
      const status = String(plan.status || '').trim() || '未标明';
      result[status] = (result[status] || 0) + 1;
      return result;
    }, {});
    const departments = plans.reduce((result, plan) => {
      const name = String(plan.department || '').trim();
      const key = !name || name === '--' ? '未标明' : name;
      result[key] = (result[key] || 0) + 1;
      return result;
    }, {});
    const statusOrder = ['草稿', '审核中', '审核失败', '未开始', '进行中', '已结束', '中止'];
    const statuses = Object.keys(counts).sort((a,b) => (statusOrder.indexOf(a) < 0 ? 99 : statusOrder.indexOf(a)) - (statusOrder.indexOf(b) < 0 ? 99 : statusOrder.indexOf(b)) || a.localeCompare(b, 'zh-CN'));
    const groups = Object.entries(departments).sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'));
    const row = (name, count) => `<div class="dashboard-data-row"><span>${esc(name)}</span><div class="executive-bar" aria-hidden="true"><i style="width:${total ? count / total * 100 : 0}%"></i></div><strong>${count} 个</strong><span>${total ? (count / total * 100).toFixed(1) : '0.0'}%</span></div>`;
    return `<div class="view admin-view">${tabs('dashboard')}<div class="dashboard executive-dashboard">
      <header class="dashboard-heading"><h1>IDP 开展看板</h1></header>
      <p class="dashboard-scope">统计范围：当前项目已加载的 ${total} 条计划记录，数据随计划列表变化。</p>
      <div class="dashboard-real-metrics"><div><span>计划总数</span><strong>${total}<small> 个</small></strong></div><div><span>涉及学员</span><strong>${people}<small> 人</small></strong><p>按有工号的学员去重</p></div><div><span>进行中</span><strong>${counts['进行中'] || 0}<small> 个</small></strong></div><div><span>已结束</span><strong>${counts['已结束'] || 0}<small> 个</small></strong></div></div>
      <div class="dashboard-real-grid"><section class="executive-panel"><div class="executive-panel-head"><h2>计划状态分布</h2><span>按计划数量统计</span></div>${total ? `<div class="dashboard-data-list">${statuses.map(status => row(status,counts[status])).join('')}</div>` : '<p class="dashboard-no-data">暂无计划记录</p>'}</section>
      <section class="executive-panel"><div class="executive-panel-head"><h2>部门计划分布</h2><span>按计划所属部门统计</span></div>${total ? `<div class="dashboard-data-list">${groups.map(([name,count]) => row(name,count)).join('')}</div>` : '<p class="dashboard-no-data">暂无计划记录</p>'}</section></div>
    </div></div>`;
  }

  function statsDateRange() {
    const { start, end } = state.stats.filters;
    return `<div class="date-range"><span class="calendar">◷</span><input data-stats-filter="start" value="${esc(start)}" placeholder="开始日期"/><span class="dash">-</span><input data-stats-filter="end" value="${esc(end)}" placeholder="结束日期"/></div>`;
  }

  function statsPeriodPicker() {
    const choices = ['近一年', '2025', '2024'];
    return `<div class="stats-period-wrap ${state.stats.periodOpen ? 'is-open' : ''}">
      <button class="stats-period" data-action="stats-period-toggle">${state.stats.period}</button><span class="stats-period-arrow">⌄</span>
      ${state.stats.periodOpen ? `<div class="stats-period-menu">${choices.map((choice) => `<button class="stats-period-option ${choice === state.stats.period ? 'is-selected' : ''}" data-action="stats-period-choose" data-payload="${choice}">${choice}</button>`).join('')}</div>` : ''}
    </div>`;
  }

  function statsStatusPicker() {
    const choices = ['全部', ...source.statistics.completion.map((item) => item.name)];
    return `<div class="filter-item"><label>状态:</label><div class="stats-status-picker ${state.stats.statusOpen ? 'is-open' : ''}">
      <button class="select-field" data-action="stats-status-toggle">${state.stats.filters.status}</button><span class="select-arrow">⌄</span>
      ${state.stats.statusOpen ? `<div class="stats-status-menu">${choices.map((choice) => `<button class="select-option ${choice === state.stats.filters.status ? 'is-selected' : ''}" data-action="stats-status-choose" data-payload="${choice}">${choice}</button>`).join('')}</div>` : ''}
    </div></div>`;
  }

  function statsRows() {
    const { keyword, mentor, status } = state.stats.filters;
    return source.plans.map((row, index) => ({
      ...row,
      ...(source.statistics.visibleRows[index] || { totalActions: '—', completedActions: '—', reflections: '—', helpRequests: '—' }),
    })).filter((row) => {
      const person = `${row.learner}${row.employeeId}`;
      return (!keyword || person.includes(keyword))
        && (!mentor || row.mentor.includes(mentor))
        && (status === '全部' || row.status === status);
    });
  }

  function completionChart() {
    const completion = source.statistics.completion;
    const total = source.statistics.total;
    const circumference = 2 * Math.PI * 99;
    let offset = 0;
    const segments = completion.map((item) => {
      if (!item.value) return '';
      const length = (item.value / total) * circumference;
      const segment = `<circle class="stats-donut-segment" cx="400" cy="147" r="99" fill="none" stroke="${item.color}" stroke-width="48" stroke-dasharray="${length.toFixed(2)} ${circumference.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 400 147)"/>`;
      offset += length;
      return segment;
    }).join('');
    const legend = completion.map((item) => `<span class="stats-legend-item"><i style="background:${item.color}"></i>${item.name}</span>`).join('');
    return `<section class="stats-chart stats-completion-chart" aria-label="计划完成情况">
      <h2 class="stats-finish-title">计划完成情况</h2>
      <div class="stats-donut-stage">
        <svg class="stats-donut-svg" viewBox="0 0 832 348" role="img" aria-label="计划总数 ${total}">
          ${segments}
          <g class="stats-donut-center"><text x="400" y="142">计划总数</text><text class="stats-donut-total" x="400" y="172">${total}</text></g>
          <g class="stats-donut-callouts">
            <path d="M400 24 L400 0 L422 0"/><text x="423" y="-2">审核中<tspan x="423" dy="17">0.39%</tspan></text>
            <path d="M301 116 L255 116 L244 111"/><text x="236" y="110" text-anchor="end">已结束<tspan x="236" dy="17">43.31%</tspan></text>
            <path d="M499 135 L558 135 L568 128"/><text x="575" y="126">草稿<tspan x="575" dy="17">48.42%</tspan></text>
            <path d="M386 246 L386 270 L366 270"/><text x="360" y="286" text-anchor="end">审核失败<tspan x="360" dy="17">5.91%</tspan></text>
          </g>
        </svg>
        <div class="stats-legend">${legend}</div>
      </div>
    </section>`;
  }

  function statsScale(values) {
    const highest = Math.max(...values);
    if (highest <= 2) return { max: 2, ticks: [0, 1, 2] };
    if (highest <= 9) return { max: 9, ticks: [0, 2, 4, 6, 8, 9] };
    const max = Math.ceil(highest / 4) * 4;
    return { max, ticks: Array.from({ length: max / 4 + 1 }, (_, index) => index * 4) };
  }

  function additionChart() {
    const values = source.statistics.additions[state.stats.period];
    const { max, ticks } = statsScale(values);
    const x = (index) => 110 + index * (680 / 11);
    const y = (value) => 278 - (value / max) * 232;
    const points = values.map((value, index) => ({ value, x: x(index), y: y(value), month: `${index + 1}月` }));
    const active = state.stats.activePoint === null ? null : points[state.stats.activePoint];
    const grid = ticks.map((tick) => `<g><line x1="80" y1="${y(tick)}" x2="796" y2="${y(tick)}"/><text x="68" y="${y(tick) + 4}" text-anchor="end">${tick}</text></g>`).join('');
    const months = points.map((point) => `<text x="${point.x}" y="292" text-anchor="middle">${point.month}</text>`).join('');
    const line = points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
    return `<section class="stats-chart stats-addition-chart" aria-label="计划新增情况">
      <div class="stats-addition-header"><h2>计划新增情况</h2>${statsPeriodPicker()}</div>
      <div class="stats-line-stage">
        <svg class="stats-line-svg" viewBox="0 0 832 316" role="img" aria-label="${state.stats.period}计划新增情况">
          <g class="stats-line-grid">${grid}</g>
          <polyline class="stats-line-path" points="${line}"/>
          <g class="stats-line-points">${points.map((point, index) => `<g class="stats-line-point ${state.stats.activePoint === index ? 'is-active' : ''}" data-action="stats-point" data-payload="${index}" tabindex="0" role="button" aria-label="${point.month}新增 ${point.value} 条"><title>${point.month}：${point.value}</title><circle class="stats-point-hit" cx="${point.x}" cy="${point.y}" r="12"/><circle cx="${point.x}" cy="${point.y}" r="2.4"/></g>`).join('')}</g>
          <g class="stats-line-months">${months}</g>
        </svg>
        ${active ? `<div class="stats-line-tooltip" style="left:${(active.x / 832 * 100).toFixed(1)}%;top:${Math.max(18, active.y - 8)}px"><b>${active.month}</b><span>新增计划 ${active.value}</span></div>` : ''}
      </div>
    </section>`;
  }

  function statsTableRows(rows) {
    if (!rows.length) return emptyRow(15);
    return rows.map((row) => `<tr>
      <td>${check(false, 'noop')}</td><td><span class="row-name">${esc(row.name)}</span></td><td>${esc(row.createdAt)}</td><td>${esc(row.period)}</td><td>${esc(row.learner)}</td><td>${esc(row.employeeId)}</td><td>${esc(row.department)}</td><td>${esc(row.position)}</td><td>${esc(row.mentor)}</td>
      <td><span class="stats-status"><i></i>${esc(row.status)}</span></td><td><span class="stats-progress"><i></i><em>0%</em></span></td><td>${row.totalActions}</td><td>${row.completedActions}</td><td>${row.reflections}</td><td>${row.helpRequests}</td>
    </tr>`).join('');
  }

  function statsPagination(total) {
    const pageCount = Math.max(1, Math.ceil(total / 10));
    const pages = pageCount > 6 ? [1, 2, 3, 4, 5, 6] : Array.from({ length: pageCount }, (_, index) => index + 1);
    return `<div class="pagination stats-pagination"><span>共 ${total} 条</span><button class="page-btn" data-action="stats-page" data-payload="${Math.max(1, state.stats.page - 1)}" ${state.stats.page === 1 ? 'disabled' : ''}>‹</button>${pages.map((number) => `<button class="page-btn ${state.stats.page === number ? 'is-active' : ''}" data-action="stats-page" data-payload="${number}">${number}</button>`).join('')}${pageCount > 6 ? `<span class="page-ellipsis">…</span><button class="page-btn" data-action="stats-page" data-payload="${pageCount}">${pageCount}</button>` : ''}<button class="page-btn" data-action="stats-page" data-payload="${Math.min(pageCount, state.stats.page + 1)}" ${state.stats.page === pageCount ? 'disabled' : ''}>›</button><select class="pager-select"><option>10条/页</option></select><span>前往</span><input class="page-input" value="${state.stats.page}"/><span>页</span></div>`;
  }

  function statsPage() {
    const field = (label, key, placeholder = '请输入') => `<div class="filter-item"><label>${label}:</label><input class="field" data-stats-filter="${key}" value="${esc(state.stats.filters[key])}" placeholder="${placeholder}"/></div>`;
    const staticSelect = (label) => `<div class="filter-item"><label>${label}:</label><div class="stats-static-select"><button class="select-field" type="button">请选择</button><span class="select-arrow">⌄</span></div></div>`;
    const filteredRows = statsRows();
    const isDefault = !Object.values(state.stats.filters).some((value) => value && value !== '全部');
    const total = isDefault ? source.statistics.total : filteredRows.length;
    const pageRows = filteredRows.slice((state.stats.page - 1) * 10, state.stats.page * 10);
    return `<div class="view admin-view">${tabs('stats')}<div class="page-pad">
      <section class="stats-top"><div class="stats-charts">${completionChart()}${additionChart()}</div></section>
      <section class="filter-panel stats-filter">${field('学员姓名/工号', 'keyword')}${staticSelect('人员')}${staticSelect('部门')}${staticSelect('岗位')}${field('导师姓名/工号', 'mentor')}${statsStatusPicker()}<div class="filter-item"><label>计划期限:</label>${statsDateRange()}</div><div class="filter-actions">${button('查询','stats-query',{primary:true})}${button('重置并刷新','stats-reset')}</div></section>
      <div class="tool-row stats-tool-row">${button('导出列表','stats-export',{primary:true})}${button('导出计划详情','stats-export',{primary:true})}${button('催促学习','stats-export',{primary:true})}${button('导出全部','stats-export',{primary:true})}</div>
      <div class="info-banner">导出全部计划详情操作正在后台执行，您可以离开本页面进行其他操作，稍后再回来下载。</div>
      <div class="table-frame stats-table"><table class="data-table"><thead><tr><th class="col-check"></th><th>项目名称</th><th>创建时间</th><th>计划期限</th><th>学员</th><th>学员工号</th><th>部门</th><th>岗位</th><th>导师</th><th>状态</th><th>行动计划完成情况</th><th>总行动计划数</th><th>已完成行动计划</th><th>学习心得</th><th>求助记录</th></tr></thead><tbody>${statsTableRows(pageRows)}</tbody></table></div>
      ${statsPagination(total)}
    </div></div>`;
  }

  function toggleRow(label, key, help) {
    return `<div class="setting-row"><span class="row-label">${label}：</span><label class="switch"><input type="checkbox" data-setting="${key}" ${state.settings[key] ? 'checked' : ''}/><span class="switch-track"></span></label><span class="setting-help">${help}</span></div>`;
  }

  function noticeGrid() {
    return `<div class="notice-grid">${source.systemSettings.notificationEvents.map((event) => `<div class="notice-label">${event}：</div>${source.systemSettings.notificationChannels.map((channel) => {
      const value = state.settings.notices[event][channel];
      return `<label class="notice-cell"><input type="checkbox" data-notice="${esc(event)}::${esc(channel)}" ${value ? 'checked' : ''}/><span>${channel}</span></label>`;
    }).join('')}`).join('')}</div>`;
  }

  function radio(label, name, key, yes) {
    return `<label class="radio"><input type="radio" name="${name}" data-radio="${key}" value="${yes}" ${state.settings[key] === yes ? 'checked' : ''}/><span>${label}</span></label>`;
  }

  function settingsPage() {
    const mentor = source.systemSettings.mentors[0];
    const sections = {
      'templates': `<section class="setting-section"><h2 class="setting-title">IDP 模板</h2>${window.IDP_TEMPLATES.list()}</section>`,
      'audit': `<section class="setting-section"><h2 class="setting-title">审核流程设置</h2>${toggleRow('审核流','audit','开启审核流程后，所有IDP计划在下发时都必须经过审核才能下发至学员，审核流的设置请参见审核管理。')}</section>`,
      'mentors': `<section class="setting-section"><h2 class="setting-title">个人发展计划导师名单</h2><div class="mentor-toolbar">${button('添加导师','add-mentor',{primary:true})}${button('删除导师','mentor-delete',{primary:true})}</div><p class="module-intro">名单中的导师，在学员端默认开启 “我辅导的” 页面并有“下发计划”的按钮</p><table class="settings-mini-table"><thead><tr><th style="width:48px">${check(false,'noop')}</th><th>工号</th><th>姓名</th><th>岗位</th><th>部门</th><th>操作</th></tr></thead><tbody><tr><td>${check(false,'noop')}</td><td>${mentor.employeeId}</td><td>${mentor.name}</td><td>${mentor.role}</td><td>${mentor.department}</td><td>${button('删除','mentor-delete',{textDanger:true})}</td></tr></tbody></table><div class="small-pager"><span>共 1 条</span><button class="page-btn" disabled>‹</button><button class="page-btn is-active">1</button><button class="page-btn" disabled>›</button><select class="pager-select"><option>5条/页</option></select><span>前往</span><input class="page-input" value="1"/><span>页</span></div></section>`,
      'notices': `<section class="setting-section"><h2 class="setting-title">项目消息通知设置</h2><div class="mentor-toolbar">${button('编辑消息模板','noop',{primary:true})}</div>${noticeGrid()}</section>`,
      'operations': `<section class="setting-section"><h2 class="setting-title">学员、讲师端操作设置</h2>${toggleRow('允许上传封面','uploadCover','开启后，学员和讲师可以上传本地图片作为个人发展计划的封面')}${toggleRow('允许导师互相修改任务内容','mentorEdit','开启后，同一个项目中的导师可以互相修改在学员具体计划的任务')}</section>`,
    };
    const nav = [['templates','IDP 模板'],['audit','审核流程设置'],['mentors','导师名单'],['notices','项目消息通知设置'],['operations','学员、讲师端操作设置']];
    return `<div class="view admin-view">${tabs('settings')}<div class="settings-layout"><nav class="settings-nav" aria-label="系统设置菜单">${nav.map(([id,label])=>`<button type="button" data-action="settings-section" data-payload="${id}" class="${state.settingsSection===id?'is-active':''}" ${state.settingsSection===id?'aria-current="page"':''}>${label}</button>`).join('')}</nav><div class="settings-main"><div class="settings-page">${sections[state.settingsSection]}</div>${state.settingsSection==='templates'?'':`<div class="settings-save">${button('保存','save-settings',{primary:true})}</div>`}</div></div></div>`;
  }

  function calendar() {
    if (!state.editor.calendar) return '';
    const base = state.editor.calendarMonth || new Date().toISOString().slice(0, 7);
    const [year, monthIndex] = base.split('-').map(Number);
    const month = (offset) => {
      const first = new Date(year, monthIndex - 1 + offset, 1);
      const cells = Array.from({ length: 42 }, (_, i) => {
        const d = new Date(first.getFullYear(), first.getMonth(), i - first.getDay() + 1);
        const value = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
        return `<button class="calendar-day ${d.getMonth() !== first.getMonth() ? 'muted' : ''} ${value === state.editor.start || value === state.editor.end ? 'active' : ''}" data-action="calendar-day" data-payload="${value}">${d.getDate()}</button>`;
      }).join('');
      return `<div class="calendar-month"><div class="calendar-head"><button data-action="calendar-shift" data-payload="-1" aria-label="上个月">‹</button><strong>${first.getFullYear()} 年 ${first.getMonth()+1} 月</strong><button data-action="calendar-shift" data-payload="1" aria-label="下个月">›</button></div><div class="calendar-grid">${['日','一','二','三','四','五','六'].map((day) => `<span class="calendar-day muted">${day}</span>`).join('')}${cells}</div></div>`;
    };
    return `<div class="calendar-pop">${month(0)}${month(1)}</div>`;
  }

  function editorPage() {
    const e = state.editor;
    const person = e.person;
    const personContent = person ? `<div class="person-summary"><span>工号：<strong>${esc(person.employeeId)}</strong></span><span>姓名：<strong>${esc(person.name)}</strong></span><span>部门：<strong>${esc(person.department)}</strong></span><span>岗位：<strong>${esc(person.position)}</strong></span>${e.mode === 'new' ? button('重新选择','add-student',{primary:true}) : ''}<div class="mentor-line">导师：　<span class="btn text">＋ 添加导师</span></div></div>` : button('添加学员','add-student',{primary:true});
    const isEdit = e.mode === 'edit';
    const coverControls = `<div class="cover-controls"><button data-action="cover">点击上传</button><button data-action="cover">选择封面</button></div>`;
    return `<div class="view plan-editor"><div class="plan-editor-header"><div class="plan-editor-title">${isEdit ? '编辑计划' : '新建计划'}</div><button class="header-close" data-action="exit-editor">×</button></div><div class="editor-scroll"><div class="editor-layout"><aside class="editor-step-card"><div class="step-title"><span class="step-number">1</span>计划信息</div><div class="step-line"></div><div class="step-sub is-active">人员信息</div><div class="step-sub">计划基本信息</div></aside><section class="editor-main"><div class="editor-panel"><h2 class="panel-heading">人员信息</h2>${personContent}</div><div class="editor-panel"><h2 class="panel-heading">计划基本信息</h2><div class="input-line"><div class="form-stack"><label class="editor-label"><span class="required">计划名称：</span><span class="counter-field"><input class="field" maxlength="20" data-editor="name" value="${esc(e.name)}" placeholder="请输入计划名称"/><span class="counter">${e.name.length}/20</span></span></label><label class="editor-label"><span class="required">计划期限：</span><span style="position:relative;flex:1">${dates(false)}${calendar()}</span></label><label class="editor-label"><span>计划描述：</span><span class="counter-field"><textarea class="description" maxlength="1000" data-editor="description" placeholder="请描述计划背景、目的等信息">${esc(e.description)}</textarea><span class="counter">${e.description.length}/1000</span></span></label></div><div class="cover-area"><span class="required">封面图片：</span><div class="cover-box">${coverArt()}</div>${coverControls}</div></div></div></section></div></div><div class="editor-footer">${button('退出','exit-editor')}${button('保存','save-editor',{primary:true})}</div></div>`;
  }

  function detailInfo() {
    const item = source.monitorDetail;
    return `<div class="detail-content"><section class="detail-hero"><div class="detail-cover">${coverArt()}</div><div class="detail-head"><h1>${item.title}</h1><div class="detail-meta"><span>计划期限：　${item.period}</span><span>学员：　${item.learner}</span><span>导师：　<span class="mentor-token">${item.mentor}</span></span></div></div></section><section class="detail-section"><h2 class="detail-section-title">职业发展目标</h2><div class="info-capsule"><div class="capsule-head"><span class="capsule-icon">◎</span>职业目标</div><div class="capsule-body">${item.careerGoal}</div></div><div class="info-capsule"><div class="capsule-head"><span class="capsule-icon">♟</span>目标挑战</div><div class="capsule-body">${item.goalChallenge}</div></div><div class="info-capsule"><div class="capsule-head"><span class="capsule-icon">♟</span>个人优势</div><div class="capsule-body">${item.personalStrengths}</div></div></section><section class="detail-section"><h2 class="detail-section-title">我的特别改进项</h2>${item.improvementItems.map((improve) => `<div class="info-capsule"><div class="capsule-head"><span class="capsule-icon">◎</span>${improve}</div></div>`).join('')}</section><section class="detail-section"><h2 class="detail-section-title">个人能力提升计划</h2><div class="narrative-grid"><div class="narrative-card"><b>能力发展提升项（现状不足）</b><br/>产品项目管理能力有待加强，特别是在应对突发高优先级需求干扰、资源合理分配以及提升内外部传达效率方面，目前存在因频繁让步、沟通成本高而导致需求延期的情况。</div><div class="narrative-card"><b>原因分析（结合实际工作分析不足原因）：</b><br/>缺乏对突发高优先级需求的有效评估与缓冲机制，导致原有计划轻易被打破；同时在资源协调和沟通传达上缺乏标准化流程，导致信息不对称和资源利用效率低下，被动应对多于主动管理。</div><div class="narrative-card"><b>提升\\改进目标：</b><br/>建立科学的需求优先级评估体系、资源动态分配机制及高效沟通协作流程，提升抗干扰能力和资源利用率，确保持续避免非核心需求延期，提升项目交付准时率。</div></div></section><section class="detail-section"><h2 class="detail-section-title">个人现状总结</h2><div class="narrative-grid"><div class="narrative-card">负责产品全生命周期管理，重点聚焦于项目需求的落地执行与进度把控，需协调多方资源确保项目按时交付。</div><div class="narrative-card">具备扎实的产品设计能力，但在应对突发高优先级需求干扰、资源分配及高效沟通方面存在挑战，导致原计划频繁让步，项目进度受阻。</div></div></section></div>`;
  }

  function taskCatalog() {
    return `<div class="detail-content"><div class="catalog">${source.taskCatalog.stages.map((stage) => {
      const collapsed = state.collapsed.has(stage.stage);
      return `<section class="stage-card"><button class="stage-head" data-action="stage-toggle" data-payload="${stage.stage}">阶段${stage.stage}:${stage.title}<span class="stage-period">阶段期限:${source.taskCatalog.period}</span><span class="stage-caret">${collapsed ? '⌄' : '⌃'}</span></button>${collapsed ? '' : stage.tasks.map((task) => `<div class="task-row"><span class="task-icon">▣</span><span>${task}</span></div>`).join('')}<div class="task-row stage-review"><span class="task-icon">▣</span><span>阶段${stage.stage}:${stage.title}的阶段回顾</span></div></section>`;
    }).join('')}<section class="stage-card"><div class="stage-head">计划总结<span class="stage-period">阶段期限:${source.taskCatalog.period}</span></div><div class="task-row"><span class="task-icon">▣</span><span>${source.monitorDetail.title}</span></div></section></div></div>`;
  }

  function detailPage() {
    const row = state.detailPlan;
    const query = new URLSearchParams({ monitor: '1', name: row.name, learner: row.learner, period: row.period, status: row.status });
    return `<div class="view plan-detail"><iframe class="monitor-frame" title="计划监控" src="student.html?${esc(query.toString())}"></iframe></div>`;
  }

  const batchPeople = [
    { employeeId:'4521', name:'蔡涵哲', username:'蔡涵哲', department:'TDL' },
    { employeeId:'test4506', name:'gaoyuan-xueyuan', username:'gaoyuan', department:'上海-时代光华-产品部' },
    { employeeId:'1421379xueyuan', name:'1421379xueyuan', username:'1421379xueyuan', department:'高级客户部' },
    { employeeId:'dscn05', name:'dscn05', username:'dscn05', department:'TDL' },
    { employeeId:'dscn04', name:'dscn04', username:'dscn04', department:'TDL' },
    { employeeId:'dscn03', name:'dscn03', username:'dscn03', department:'TDL' },
  ];

  function batchDrawer() {
    const b = state.batch;
    const rows = b.people.map(p => `<tr><td><input type="checkbox" data-action="batch-row" data-payload="${esc(p.employeeId)}" ${b.selected.has(p.employeeId) ? 'checked' : ''} aria-label="选择${esc(p.name)}"></td><td>${esc(p.employeeId)}</td><td>${esc(p.name)}</td><td>--</td><td>${esc(p.department)}</td><td>${button('删除','batch-remove',{text:true,payload:p.employeeId})}</td></tr>`).join('');
    const available = batchPeople.filter(p => !b.pending.has(p.employeeId) && (b.category === '部门') && (b.department ? p.department === b.department : b.includeChildren || p.department === 'TDL') && (b.searchScope !== '待选' || !b.appliedQuery || `${p.employeeId} ${p.name}`.toLowerCase().includes(b.appliedQuery.toLowerCase())));
    const chosen = batchPeople.filter(p => b.pending.has(p.employeeId) && (b.searchScope !== '已选' || !b.appliedQuery || `${p.employeeId} ${p.name}`.toLowerCase().includes(b.appliedQuery.toLowerCase())));
    const listRow = (p, side) => `<div class="picker-row"><input type="checkbox" data-action="picker-check" data-payload="${side}:${esc(p.employeeId)}" ${(side === 'available' ? b.availableChecks : b.chosenChecks).has(p.employeeId) ? 'checked' : ''} aria-label="选择${esc(p.name)}"><span title="${esc(p.employeeId)}">${esc(p.employeeId)}</span><span title="${esc(p.name)}">${esc(p.name)}</span>${side === 'available' ? `<span title="${esc(p.department)}">${esc(p.department)}</span>` : ''}</div>`;
    const popup = b.popup === 'people' ? `<div class="picker-mask"><aside class="picker-drawer" role="dialog" aria-modal="true" aria-label="添加人员"><header class="picker-header"><strong>添加人员</strong><button class="modal-close" data-action="batch-popup-close" aria-label="关闭">×</button></header><div class="picker-layout"><aside class="picker-sidebar">${['部门','岗位','群组'].map(category => `<section class="picker-category"><button class="picker-category-title" data-action="picker-category" data-payload="${category}">${category}<span>${b.category === category ? '⌃' : '⌄'}</span></button>${b.category === category ? (category === '部门' ? `<div class="picker-category-content"><label class="picker-subtypes"><input type="checkbox" data-action="picker-subtypes" ${b.includeChildren ? 'checked' : ''}> 包含子类</label><input class="field" data-batch="departmentQuery" value="${esc(b.departmentQuery)}" placeholder="请输入关键字" aria-label="搜索部门"><button class="picker-department ${!b.department ? 'active' : ''}" data-action="picker-department" data-payload="">⌄　TDL</button>${[...new Set(batchPeople.map(p => p.department).filter(d => d !== 'TDL'))].filter(d => d.includes(b.departmentQuery)).map(d => `<button class="picker-department ${b.department === d ? 'active' : ''}" data-action="picker-department" data-payload="${esc(d)}">　${esc(d)}</button>`).join('')}</div>` : `<div class="picker-category-content picker-unavailable">${category}数据尚未采集</div>`) : ''}</section>`).join('')}</aside><main class="picker-main"><div class="picker-search"><select data-batch="searchScope" aria-label="查询范围"><option ${b.searchScope === '待选' ? 'selected' : ''}>待选</option><option ${b.searchScope === '已选' ? 'selected' : ''}>已选</option></select><input class="field" data-batch="query" value="${esc(b.query)}" placeholder="工号/姓名" aria-label="工号或姓名">${button('查询','batch-search',{primary:true})}</div><div class="picker-transfer"><section class="picker-list"><header>待选区（${available.length}）</header><div class="picker-columns"><input type="checkbox" data-action="picker-check-all" data-payload="available" ${available.length && available.every(p => b.availableChecks.has(p.employeeId)) ? 'checked' : ''} ${available.length ? '' : 'disabled'} aria-label="全选待选人员"><span>工号</span><span>姓名</span><span>部门</span></div><div class="picker-list-body">${available.map(p => listRow(p,'available')).join('') || '<div class="picker-empty">暂无数据</div>'}</div><footer>20条/页　　1 / 1</footer></section><div class="picker-actions">${button('移入 ›','picker-move-in',{disabled:!b.availableChecks.size})}${button('‹ 移出','picker-move-out',{disabled:!b.chosenChecks.size})}${button('本页 »','picker-page-in',{primary:true,disabled:!available.length})}${button('« 本页','picker-page-out',{disabled:!chosen.length})}</div><section class="picker-list"><header>已选择（${b.pending.size}）<button data-action="picker-clear" ${b.pending.size ? '' : 'disabled'}>移除全部</button></header><div class="picker-columns selected"><input type="checkbox" data-action="picker-check-all" data-payload="chosen" ${chosen.length && chosen.every(p => b.chosenChecks.has(p.employeeId)) ? 'checked' : ''} ${chosen.length ? '' : 'disabled'} aria-label="全选已选人员"><span>工号</span><span>姓名</span></div><div class="picker-list-body">${chosen.map(p => listRow(p,'chosen')).join('') || '<div class="picker-empty">暂无数据</div>'}</div><footer></footer></section></div></main></div><footer class="picker-foot">${button('取消','batch-popup-close')}${button('确定','batch-add',{primary:true})}</footer></aside></div>` : b.popup === 'import' ? `<div class="overlay batch-popup"><section class="modal medium"><div class="modal-head">导入人员<button class="modal-close" data-action="batch-popup-close">×</button></div><div class="modal-body"><p>第一步：请先下载导入模板，按照模板格式填写内容后上传，此操作为覆盖操作。</p>${button('下载导入模板','batch-import-unavailable',{primary:true})}<p>第二步：选择文件</p><div class="batch-upload">将文件拖到此处，或点击选择文件<br>支持的扩展名：.xlsx .xls</div></div><div class="modal-foot">${button('取消','batch-popup-close')}${button('上传','batch-import-unavailable',{primary:true})}</div></section></div>` : '';
    return `<div class="batch-mask"><aside class="batch-drawer"><header class="batch-header">批量下发<button class="modal-close" data-action="batch-close" aria-label="关闭">×</button></header><div class="batch-body"><h2 class="panel-heading">人员信息</h2><div class="batch-tools">${button('添加学员','batch-people',{primary:true})}${button('导入学员','batch-import',{primary:true})}${button('删除学员','batch-delete-people',{primary:true})}</div><div class="batch-table"><table><thead><tr><th><input type="checkbox" data-action="batch-all" ${b.people.length && b.selected.size === b.people.length ? 'checked' : ''} ${b.people.length ? '' : 'disabled'} aria-label="全选学员"></th><th>工号</th><th>姓名</th><th>岗位</th><th>部门</th><th>操作</th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="batch-empty">暂无数据</td></tr>'}</tbody></table><div class="batch-pagination">‹　1　›　5条/页　前往　1　页</div></div><h2 class="panel-heading">计划基本信息</h2><label class="batch-field"><span class="required">计划名称：</span><input class="field" maxlength="20" data-batch="name" value="${esc(b.name)}" placeholder="请输入计划名称"></label><label class="batch-field"><span class="required">计划期限：</span><span class="batch-dates"><input type="date" data-batch="start" value="${esc(b.start)}"> ~ <input type="date" data-batch="end" value="${esc(b.end)}"></span></label><label class="batch-field"><span>计划描述：</span><textarea class="description" maxlength="1000" data-batch="description" placeholder="请描述计划背景、目的等信息">${esc(b.description)}</textarea></label></div><footer class="batch-foot">${button('取消','batch-close')}${button('确定','batch-submit',{primary:true})}</footer></aside></div>${popup}`;
  }

  function modal() {
    if (!state.modal) return '';
    if (state.modal === 'module') return moduleDrawer();
    if (state.modal === 'student') {
      const query = state.editor.search.toLowerCase();
      const results = query ? testAccounts.filter((person) => person.label.toLowerCase().includes(query)) : [];
      return `<div class="overlay"><section class="modal narrow"><div class="modal-head">添加学员<button class="modal-close" data-action="modal-close">×</button></div><div class="modal-body"><div class="student-search"><input class="field" data-editor="search" value="${esc(state.editor.search)}" placeholder="请输入用户名/姓名/工号"/>${button('搜索','student-search',{primary:true})}</div><div class="search-results">${results.map((person) => `<button class="search-result ${state.editor.pending?.employeeId === person.employeeId ? 'is-active' : ''}" data-action="student-pick" data-payload="${esc(person.employeeId)}">${person.label}</button>`).join('')}</div></div><div class="modal-foot">${button('取消','modal-close')}${button('确定','student-confirm',{primary:true})}</div></section></div>`;
    }
    if (state.modal === 'mentor') return `<div class="overlay"><section class="modal wide"><div class="modal-head">添加人员<button class="modal-close" data-action="modal-close">×</button></div><div class="modal-body"><div class="modal-searchbar"><input class="field" placeholder="工号/姓名/用户名"/>${button('⌕','mentor-search',{primary:true})}</div><div class="mentor-picker"><div class="mentor-tree"><div class="tree-node">⌄　时代光华</div><div class="tree-node indent">⌄　本部</div><div class="tree-node indent">　　总部</div><div class="tree-node indent">　　研发板块</div></div><div class="mentor-grid"><table><thead><tr><th>工号</th><th>姓名</th><th>用户名</th><th>部门</th><th>岗位</th></tr></thead><tbody><tr><td colspan="5"><div class="dialog-empty">暂无数据</div></td></tr></tbody></table></div></div></div><div class="modal-foot">${button('取消','modal-close')}${button('添加','mentor-submit',{primary:true})}</div></section></div>`;
    if (state.modal === 'leave') return confirmModal('提示','您有编辑的内容未保存。确实确认退出？','leave-confirm');
    if (state.modal === 'delete') return confirmModal('提示','确定删除该计划吗？','delete-confirm');
    if (state.modal === 'batch') return confirmModal('提示','确定删除已选择的计划吗？','batch-confirm');
    return '';
  }

  function moduleDrawer() {
    const form = state.moduleEditor;
    if (!form) return '';
    const counterField = (value, max, content, multiline = false) => `<div class="module-counter-field ${multiline ? 'is-multiline' : ''}">${content}<span class="counter">${value.length}/${max}</span></div>`;
    return `<div class="module-drawer-mask"><aside class="module-drawer" role="dialog" aria-modal="true" aria-labelledby="module-drawer-title">
      <header class="module-drawer-head"><h2 id="module-drawer-title">新增栏目信息</h2><button class="modal-close" data-action="module-cancel" aria-label="关闭">×</button></header>
      <div class="module-drawer-body">
        <label class="module-form-row"><span class="module-form-label required">栏目名称：</span>${counterField(form.name,20,`<input class="field module-control" data-module-property="name" maxlength="20" value="${esc(form.name)}" placeholder="请输入栏目名称"/>`)}</label>
        <label class="module-form-row"><span class="module-form-label">提示语<span class="module-help-mark">?</span>：</span>${counterField(form.prompt,500,`<textarea class="module-textarea" data-module-property="prompt" maxlength="500" placeholder="请输入">${esc(form.prompt)}</textarea>`,true)}</label>
        <div class="module-fields">${form.fields.map((field,index) => `<section class="module-field-card">
          <div class="module-field-heading"><span class="module-form-label required">字段${index + 1}：</span></div>
          <div class="module-field-controls">
            ${counterField(field.name,20,`<input class="field module-control" data-module-field-property="name" data-module-index="${index}" maxlength="20" value="${esc(field.name)}" placeholder="请输入"/>`)}
            <select class="field module-control" data-module-field-property="type" data-module-index="${index}" aria-label="字段${index + 1}类型"><option value="文本框" ${['文本框','单行文本'].includes(field.type) ? 'selected' : ''}>单行文本</option><option value="文本域" ${['文本域','多行文本'].includes(field.type) ? 'selected' : ''}>多行文本</option></select>
            <select class="field module-control" data-module-field-property="required" data-module-index="${index}" aria-label="字段${index + 1}必填设置"><option ${field.required === '必填' ? 'selected' : ''}>必填</option><option ${field.required === '非必填' ? 'selected' : ''}>非必填</option></select>
          </div>
          <label class="module-field-hint"><span class="module-form-label">提示语<span class="module-help-mark">?</span>：</span>${counterField(field.prompt,500,`<textarea class="module-textarea" data-module-field-property="prompt" data-module-index="${index}" maxlength="500" placeholder="请输入">${esc(field.prompt)}</textarea>`,true)}</label>
        </section>`).join('')}</div>
        <button class="module-add-field" data-action="module-add-field">+ 新增字段</button>
      </div>
      <footer class="module-drawer-foot">${button('取消','module-cancel')}${button('确定','module-save',{primary:true})}</footer>
    </aside></div>`;
  }

  function confirmModal(title, copy, action) {
    return `<div class="overlay"><section class="modal narrow confirm-dialog" role="dialog" aria-modal="true"><div class="modal-head">${title}<button class="modal-close" data-action="modal-close">×</button></div><div class="modal-body"><p class="confirm-copy">${copy}</p></div><div class="modal-foot">${button('取消','modal-close')}${button('确定',action,{primary:true})}</div></section></div>`;
  }

  function render() {
    document.documentElement.classList.toggle('template-active', state.view === 'templates');
    let body = state.view === 'templates' ? window.IDP_TEMPLATES.render() : state.view === 'editor' ? editorPage() : state.view === 'detail' ? detailPage() : state.tab === 'stats' ? statsPage() : state.tab === 'dashboard' ? dashboardPage() : state.tab === 'settings' ? settingsPage() : listPage();
    app.innerHTML = outer(body);
  }

  function renderModuleState() {
    const viewScrollTop = app.querySelector('.view')?.scrollTop || 0;
    const drawerScrollTop = app.querySelector('.module-drawer-body')?.scrollTop || 0;
    render();
    const view = app.querySelector('.view');
    const drawerBody = app.querySelector('.module-drawer-body');
    if (view) view.scrollTop = viewScrollTop;
    if (drawerBody) drawerBody.scrollTop = drawerScrollTop;
  }

  function notify(message) {
    state.toast = message;
    render();
    window.setTimeout(() => {
      if (state.toast === message) {
        state.toast = '';
        render();
      }
    }, 2400);
  }

  function leaveEditor() {
    if (embeddedDispatch) { parent.postMessage({ type: 'idp-close-dispatch' }, location.origin); return; }
    state.editor = { mode: 'new', editIndex: null, person: null, pending: null, search: '', name: '', start: '', end: '', description: '', calendar: false };
    state.view = 'list';
    state.tab = 'plan';
  }

  let draggedSection = null;
  app.addEventListener('dragstart', event => {
    const handle = event.target.closest('[data-section-drag]');
    if (!handle || state.view !== 'templates') return;
    draggedSection = Number(handle.dataset.sectionDrag);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(draggedSection));
    handle.closest('[data-section-index]').classList.add('is-dragging');
  });
  app.addEventListener('dragover', event => {
    const target = event.target.closest('[data-section-index]');
    if (draggedSection === null || !target) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    app.querySelectorAll('.tpl-form-section.is-drop-target').forEach(el => el.classList.remove('is-drop-target'));
    target.classList.add('is-drop-target');
  });
  app.addEventListener('drop', event => {
    const target = event.target.closest('[data-section-index]');
    if (draggedSection === null || !target) return;
    event.preventDefault();
    const targetIndex = Number(target.dataset.sectionIndex);
    const after = event.clientY > target.getBoundingClientRect().top + target.getBoundingClientRect().height / 2;
    let destination = targetIndex + (after ? 1 : 0);
    if (draggedSection < destination) destination--;
    const scroll = app.querySelector('.tpl-editor-body')?.scrollTop || 0;
    if (window.IDP_TEMPLATES.reorderSection(draggedSection, destination)) { render(); const body=app.querySelector('.tpl-editor-body'); if (body) body.scrollTop=scroll; }
    draggedSection = null;
    app.querySelectorAll('.is-dragging, .is-drop-target').forEach(el => el.classList.remove('is-dragging', 'is-drop-target'));
  });
  app.addEventListener('dragend', () => {
    draggedSection = null;
    app.querySelectorAll('.is-dragging, .is-drop-target').forEach(el => el.classList.remove('is-dragging', 'is-drop-target'));
  });
  app.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && event.target.matches('.tpl-plan-section-name')) {
      const finish = event.target.closest('[data-section-index]').querySelector('[data-action="template-section-name-finish"]');
      if (finish) { event.preventDefault(); finish.click(); }
      return;
    }
    const handle = event.target.closest('[data-section-drag]');
    if (!handle || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const from = Number(handle.dataset.sectionDrag), to = from + (event.key === 'ArrowUp' ? -1 : 1);
    const scroll = app.querySelector('.tpl-editor-body')?.scrollTop || 0;
    if (window.IDP_TEMPLATES.reorderSection(from, to)) { render(); const body=app.querySelector('.tpl-editor-body'); if (body) body.scrollTop=scroll; app.querySelector(`[data-section-drag="${to}"]`)?.focus(); }
  });

  app.addEventListener('click', (event) => {
    const node = event.target.closest('[data-action]');
    if (!node) return;
    const action = node.dataset.action;
    const payload = node.dataset.payload || '';

    if (action === 'settings-section') { state.settingsSection=payload; render(); return; }
    if (action === 'templates-open') { state.view = 'templates'; window.IDP_TEMPLATES.open(); render(); return; }
    if (action === 'templates-back') { state.view = 'list'; state.tab = 'settings'; render(); return; }
    if (action.startsWith('template-')) {
      const scroll = app.querySelector('.tpl-editor-body')?.scrollTop || 0;
      if (window.IDP_TEMPLATES.handle(action, payload, node)) {
        state.view = window.IDP_TEMPLATES.isEditing() ? 'templates' : 'list';
        if (state.view === 'list') state.tab = 'settings';
        render();
        const body = app.querySelector('.tpl-editor-body');
        if (body && action !== 'template-section') body.scrollTop = scroll;
        if (action === 'template-section-add') {
          app.querySelector('.tpl-sections > :last-child .tpl-plan-section-name')?.focus();
        } else if (['template-section-toggle','template-section-name-edit','template-section-name-finish'].includes(action)) {
          const row = app.querySelector(`[data-section-index="${payload}"]`);
          const target = action === 'template-section-name-edit' ? '.tpl-plan-section-name'
            : action === 'template-section-toggle' ? '.tpl-plan-disclosure' : '[data-action="template-section-name-edit"], .tpl-plan-section-name';
          const control = row?.querySelector(target);
          control?.focus({ preventScroll: true });
          if (action === 'template-section-toggle') control?.scrollIntoView({ block: 'nearest' });
        } else if (['template-competency-link-toggle','template-custom-settings','template-action-fields-toggle'].includes(action)) {
          app.querySelector(`[data-action="${action}"]`)?.focus({ preventScroll: true });
        }
      }
      return;
    }

    if (action === 'batch-open') { state.batch = { people:[], selected:new Set(), pending:new Set(), popup:'', query:'', treeOpen:false, name:'', start:'', end:'', description:'' }; render(); return; }
    if (action === 'batch-close') { state.batch = null; render(); return; }
    if (action === 'batch-people') { state.batch.pending = new Set(state.batch.people.map(p => p.employeeId)); Object.assign(state.batch, { category:'部门', department:'', departmentQuery:'', includeChildren:true, query:'', appliedQuery:'', searchScope:'待选', availableChecks:new Set(), chosenChecks:new Set() }); state.batch.popup = 'people'; render(); return; }
    if (action === 'batch-import') { state.batch.popup = 'import'; render(); return; }
    if (action === 'batch-popup-close') { state.batch.popup = ''; render(); return; }
    if (action === 'batch-import-unavailable') return notify('原站导入接口和模板尚未采集');
    if (action === 'batch-search') { state.batch.appliedQuery = state.batch.query; state.batch.availableChecks.clear(); state.batch.chosenChecks.clear(); render(); return; }
    if (action === 'picker-category') { state.batch.category = payload; state.batch.department = ''; state.batch.availableChecks.clear(); render(); return; }
    if (action === 'picker-department') { state.batch.department = payload; state.batch.availableChecks.clear(); render(); return; }
    if (action === 'picker-subtypes') { state.batch.includeChildren = node.checked; render(); return; }
    if (action === 'picker-check') { const [side,id] = payload.split(':'); const checks = side === 'available' ? state.batch.availableChecks : state.batch.chosenChecks; node.checked ? checks.add(id) : checks.delete(id); render(); return; }
    if (action === 'picker-check-all') { const checks = payload === 'available' ? state.batch.availableChecks : state.batch.chosenChecks; const list = [...app.querySelectorAll(`input[data-action="picker-check"][data-payload^="${payload}:"]`)]; list.forEach(input => { const id = input.dataset.payload.slice(payload.length + 1); node.checked ? checks.add(id) : checks.delete(id); }); render(); return; }
    if (action === 'picker-move-in' || action === 'picker-page-in') { const ids = action === 'picker-move-in' ? state.batch.availableChecks : new Set([...app.querySelectorAll('input[data-payload^="available:"]')].map(input => input.dataset.payload.slice(10))); ids.forEach(id => state.batch.pending.add(id)); state.batch.availableChecks.clear(); render(); return; }
    if (action === 'picker-move-out' || action === 'picker-page-out' || action === 'picker-clear') { const ids = action === 'picker-clear' ? state.batch.pending : action === 'picker-move-out' ? state.batch.chosenChecks : new Set([...app.querySelectorAll('input[data-payload^="chosen:"]')].map(input => input.dataset.payload.slice(7))); [...ids].forEach(id => state.batch.pending.delete(id)); state.batch.chosenChecks.clear(); render(); return; }
    if (action === 'batch-tree') { state.batch.treeOpen = !state.batch.treeOpen; render(); return; }
    if (action === 'batch-pick') { node.checked ? state.batch.pending.add(payload) : state.batch.pending.delete(payload); render(); return; }
    if (action === 'batch-add') { state.batch.people = batchPeople.filter(p => state.batch.pending.has(p.employeeId)); state.batch.popup = ''; render(); return; }
    if (action === 'batch-row') { node.checked ? state.batch.selected.add(payload) : state.batch.selected.delete(payload); render(); return; }
    if (action === 'batch-all') { state.batch.selected = new Set(node.checked ? state.batch.people.map(p => p.employeeId) : []); render(); return; }
    if (action === 'batch-remove') { state.batch.people = state.batch.people.filter(p => p.employeeId !== payload); state.batch.selected.delete(payload); render(); return; }
    if (action === 'batch-delete-people') { if (!state.batch.selected.size) return notify('请选择学员'); state.batch.people = state.batch.people.filter(p => !state.batch.selected.has(p.employeeId)); state.batch.selected.clear(); render(); return; }
    if (action === 'batch-submit') { if (!state.batch.people.length || !state.batch.name || !state.batch.start || !state.batch.end) return notify('请添加学员并填写计划名称和期限'); return notify('批量下发提交行为尚未核实，本地未提交'); }

    if (action === 'tab') { state.view = 'list'; state.tab = payload; state.statusOpen = false; state.stats.periodOpen = false; state.stats.statusOpen = false; state.stats.activePoint = null; render(); return; }
    if (action === 'status-toggle') { state.statusOpen = !state.statusOpen; render(); return; }
    if (action === 'status-choose') { const selected = state.filters.status; state.filters.status = payload === '全部' ? [] : selected.includes(payload) ? selected.filter(status => status !== payload) : [...selected, payload]; state.selected.clear(); state.page = 1; render(); return; }
    if (action === 'query') { state.statusOpen = false; state.selected.clear(); state.page = 1; render(); return; }
    if (action === 'reset') { state.filters = { name: '', learner: '', status: [], start: '', end: '' }; state.statusOpen = false; state.selected.clear(); state.page = 1; render(); return; }
    if (action === 'row-select') { const index = Number(payload); node.checked ? state.selected.add(index) : state.selected.delete(index); render(); return; }
    if (action === 'all-select') {
      const allRows = currentPageRows();
      const all = allRows.length > 0 && allRows.every((_, index) => state.selected.has(index));
      if (all) state.selected.clear(); else allRows.forEach((_, index) => state.selected.add(index));
      render(); return;
    }
    if (action === 'page') { state.page = Number(payload); state.selected.clear(); render(); return; }
    if (action === 'stats-period-toggle') { state.stats.periodOpen = !state.stats.periodOpen; state.stats.statusOpen = false; render(); return; }
    if (action === 'stats-period-choose') { state.stats.period = payload; state.stats.periodOpen = false; state.stats.activePoint = null; render(); return; }
    if (action === 'stats-status-toggle') { state.stats.statusOpen = !state.stats.statusOpen; state.stats.periodOpen = false; render(); return; }
    if (action === 'stats-status-choose') { state.stats.filters.status = payload; state.stats.statusOpen = false; state.stats.page = 1; render(); return; }
    if (action === 'stats-point') { const index = Number(payload); state.stats.activePoint = state.stats.activePoint === index ? null : index; render(); return; }
    if (action === 'stats-page') { const pageCount = Math.max(1, Math.ceil((Object.values(state.stats.filters).some((value) => value && value !== '全部') ? statsRows().length : source.statistics.total) / 10)); state.stats.page = Math.min(pageCount, Math.max(1, Number(payload))); render(); return; }
    if (action === 'new-plan') { state.view = 'editor'; render(); return; }
    if (action === 'edit-plan') { const row = currentPageRows()[Number(payload)]; if (!row) return; const [start,end] = row.period.split(' ~ '); state.editor = { mode: 'edit', editRow: row, person: { name: row.learner, employeeId: row.employeeId, department: row.department, position: row.position }, pending: null, search: '', name: row.name, start, end, description: row.description || '', calendar: false }; state.view = 'editor'; render(); return; }
    if (action === 'monitor') { state.detailPlan = currentPageRows()[Number(payload)]; if (!state.detailPlan) return; state.view = 'detail'; render(); return; }
    if (action === 'close-detail') { state.view = 'list'; state.tab = 'plan'; render(); return; }
    if (action === 'detail-tab') { state.detailTab = payload; render(); return; }
    if (action === 'stage-toggle') { const stage = Number(payload); state.collapsed.has(stage) ? state.collapsed.delete(stage) : state.collapsed.add(stage); render(); return; }
    if (action === 'delete') { state.modal = 'delete'; state.deleteRow = currentPageRows()[Number(payload)]; render(); return; }
    if (action === 'batch-delete') { if (!state.selected.size) return notify('请至少选择一条计划'); state.modal = 'batch'; render(); return; }
    if (action === 'delete-confirm') { const index = source.plans.indexOf(state.deleteRow); if (index >= 0) source.plans.splice(index, 1); state.selected.clear(); state.modal = null; notify('已删除本地演示记录'); return; }
    if (action === 'batch-confirm') { const rows = currentPageRows(); [...state.selected].map((index) => rows[index]).forEach((row) => { const index = source.plans.indexOf(row); if (index >= 0) source.plans.splice(index, 1); }); state.selected.clear(); state.modal = null; notify('已删除本地演示记录'); return; }
    if (action === 'export' || action === 'stats-export') return notify('导出任务已提交到本地演示队列');
    if (action === 'stats-query') { state.stats.page = 1; state.stats.periodOpen = false; state.stats.statusOpen = false; state.stats.activePoint = null; render(); return; }
    if (action === 'stats-reset') { state.stats.filters = { keyword: '', mentor: '', status: '全部', start: '', end: '' }; state.stats.page = 1; state.stats.periodOpen = false; state.stats.statusOpen = false; state.stats.activePoint = null; render(); return; }
    if (action === 'add-student') { state.modal = 'student'; render(); return; }
    if (action === 'student-search') { render(); return; }
    if (action === 'student-pick') { state.editor.pending = testAccounts.find((person) => person.employeeId === payload); render(); return; }
    if (action === 'student-confirm') { if (!state.editor.pending) return notify('请选择一名学员'); state.editor.person = state.editor.pending; state.modal = null; render(); return; }
    if (action === 'calendar-day') { state.editor[state.editor.calendarTarget || 'start'] = payload; state.editor.calendar = false; render(); return; }
    if (action === 'calendar-shift') { const [y,m] = (state.editor.calendarMonth || new Date().toISOString().slice(0,7)).split('-').map(Number); const d = new Date(y,m-1+Number(payload),1); state.editor.calendarMonth = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; render(); return; }
    if (action === 'exit-editor') { state.modal = 'leave'; render(); return; }
    if (action === 'leave-confirm') { state.modal = null; leaveEditor(); render(); return; }
    if (action === 'save-editor') {
      const e = state.editor;
      if (!e.person || !e.name || !e.start || !e.end) return notify('请完成带 * 的计划信息');
      if (embeddedDispatch) { parent.postMessage({ type: 'idp-save-dispatch', plan: { name: e.name, student: e.person.name, employeeId: e.person.employeeId, department: e.person.department, position: e.person.position, mentor: '--', period: `${e.start} ~ ${e.end}`, creator: '本地测试', status: '草稿', description: e.description, actions: ['edit','delete'] } }, location.origin); return; }
      if (e.mode === 'edit') { Object.assign(e.editRow, { name: e.name, period: `${e.start} ~ ${e.end}`, description: e.description }); leaveEditor(); notify('计划已保存到本地复刻界面'); return; }
      source.plans.unshift({ name: e.name, learner: e.person.name, employeeId: e.person.employeeId, department: e.person.department.split('.').at(-1), position: '--', mentor: '--', period: `${e.start} ~ ${e.end}`, createdAt: '09-22-2026', creator: '刘金富', status: '草稿', editable: true });
      leaveEditor(); notify('计划已保存到本地复刻界面'); return;
    }
    if (action === 'cover') return notify('封面选择已保留为本地演示状态');
    if (action === 'modal-close') { state.modal = null; render(); return; }
    if (action === 'module-cancel') { state.modal = null; state.moduleEditor = null; renderModuleState(); return; }
    if (action === 'module-add-field') { state.moduleEditor?.fields.push({ name: '', type: '文本域', required: '非必填', prompt: '' }); renderModuleState(); return; }
    if (action === 'module-save') {
      const form = state.moduleEditor;
      if (!form?.name.trim()) return notify('请输入栏目名称');
      if (form.fields.some((field) => !field.name.trim())) return notify('请输入字段名称');
      state.settings.modules.unshift({ name: form.name.trim(), enabled: false, actions: ['开启', '编辑', '删除'], prompt: form.prompt, fields: form.fields.map((field) => ({ ...field })) });
      state.modal = null; state.moduleEditor = null; renderModuleState(); return;
    }
    if (action === 'add-mentor') { state.modal = 'mentor'; render(); return; }
    if (action === 'mentor-search') return notify('人员列表当前为空');
    if (action === 'mentor-submit') { state.modal = null; notify('未选择人员，未做任何保存'); return; }
    if (action === 'mentor-delete') return notify('删除导师需要确认；本地复刻未执行');
    if (action === 'save-settings') return notify('设置已保存到本地复刻界面');
    if (action === 'new-module') { state.moduleEditor = { name: '', prompt: '', fields: [{ name: '', type: '文本域', required: '非必填', prompt: '' }] }; state.modal = 'module'; renderModuleState(); return; }
    if (action === 'module-action') {
      const [index, title] = payload.split(':');
      if (title === '开启') state.settings.modules[Number(index)].enabled = true;
      if (title === '关闭') state.settings.modules[Number(index)].enabled = false;
      render(); return;
    }
  });

  app.addEventListener('input', (event) => {
    const element = event.target;
    if (state.view === 'templates' || element.hasAttribute('data-template-query') || element.hasAttribute('data-template-page-jump')) window.IDP_TEMPLATES.input(element);
    if (element.dataset.batch && state.batch) state.batch[element.dataset.batch] = element.value;
    if (element.dataset.filter) state.filters[element.dataset.filter] = element.value;
    if (element.dataset.statsFilter) state.stats.filters[element.dataset.statsFilter] = element.value;
    if (element.dataset.editor) {
      state.editor[element.dataset.editor] = element.value;
      const counter = element.closest('.counter-field')?.querySelector('.counter');
      if (counter) counter.textContent = `${element.value.length}/${element.maxLength}`;
    }
    if (element.dataset.moduleProperty && state.moduleEditor) {
      const property = element.dataset.moduleProperty;
      state.moduleEditor[property] = element.value;
      const counter = element.closest('.module-counter-field')?.querySelector('.counter');
      if (counter) counter.textContent = `${element.value.length}/${element.maxLength}`;
    }
    if (element.dataset.moduleFieldProperty && state.moduleEditor) {
      const field = state.moduleEditor.fields[Number(element.dataset.moduleIndex)];
      if (field) {
        field[element.dataset.moduleFieldProperty] = element.value;
        const counter = element.closest('.module-counter-field')?.querySelector('.counter');
        if (counter) counter.textContent = `${element.value.length}/${element.maxLength}`;
      }
    }
  });

  app.addEventListener('focusin', (event) => {
    const element = event.target;
    if (element.dataset.editor === 'start' || element.dataset.editor === 'end') {
      state.editor.calendarTarget = element.dataset.editor;
      if (!state.editor.calendar) {
        state.editor.calendar = true;
        render();
        document.querySelector(`[data-editor="${element.dataset.editor}"]`)?.focus();
      }
    }
  });

  app.addEventListener('change', (event) => {
    const element = event.target;
    if ((state.view === 'templates' || element.hasAttribute('data-template-page-size') || element.hasAttribute('data-template-page-jump')) && window.IDP_TEMPLATES.change(element)) {
      const scroll = app.querySelector('.tpl-editor-body')?.scrollTop || 0;
      const planCheck = element.closest('.tpl-editor-plan-information, .tpl-editor-action') && element.dataset.templateCheck;
      const tableScroll = element.closest('.tpl-plan-table-scroll')?.scrollLeft;
      render();
      const body = app.querySelector('.tpl-editor-body');
      if (body) body.scrollTop = scroll;
      if (planCheck) {
        const control = app.querySelector(`[data-template-check="${planCheck}"]`);
        if (tableScroll !== undefined) control.closest('.tpl-plan-table-scroll').scrollLeft = tableScroll;
        control.focus({ preventScroll: true });
      }
      return;
    }
    if (element.dataset.batch === 'departmentQuery') { render(); return; }
    if (element.dataset.setting) { state.settings[element.dataset.setting] = element.checked; render(); return; }
    if (element.dataset.radio) { state.settings[element.dataset.radio] = element.value === 'true'; render(); return; }
    if (element.dataset.notice) {
      const [eventName, channel] = element.dataset.notice.split('::');
      state.settings.notices[eventName][channel] = element.checked;
    }
    if (element.dataset.moduleFieldProperty && state.moduleEditor) {
      const field = state.moduleEditor.fields[Number(element.dataset.moduleIndex)];
      if (field) field[element.dataset.moduleFieldProperty] = element.value;
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && (state.view === 'templates' || (state.view === 'list' && state.tab === 'settings')) && window.IDP_TEMPLATES.closeOrg()) { render(); return; }
    if (event.key === 'Escape' && state.batch?.popup) { state.batch.popup=null; render(); return; }
    if (event.key === 'Escape' && state.modal) { state.modal = null; state.moduleEditor = null; render(); }
  });

  window.addEventListener('message', (event) => {
    if (event.origin === location.origin && event.source === app.querySelector('.monitor-frame')?.contentWindow && event.data?.type === 'idp-close-monitor') {
      state.view = 'list'; state.tab = 'plan'; state.detailPlan = null; render();
    }
  });

  if (embeddedDispatch) {
    state.view = 'editor';
    const raw = new URLSearchParams(location.search).get('plan');
    if (raw) { try { const plan = JSON.parse(raw); const [start,end] = plan.period.split(' ~ '); const match = testAccounts.find((person) => person.name === plan.student) || {}; state.editor = { mode:'edit', person:{ name:plan.student, employeeId:plan.employeeId || match.employeeId || '', department:plan.department || match.department || '', position:plan.position || match.position || '' }, pending:null, search:'', name:plan.name, start, end, description:plan.description || '', calendar:false }; } catch { /* 保持新建表单 */ } }
  }
  render();
})();
