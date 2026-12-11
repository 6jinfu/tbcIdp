(() => {
  'use strict';
  const key = 'idp-templates-design-v1';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid = () => `t-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const defaultActionTypes = ['在岗实践','对外交流','培训学习'];
  const defaultActivities = ['自学','课程','直播','资料'];
  const defaultPermissions = ['查看计划','填写表单','管理任务','批注','确认'];
  const defaultStageReview = () => ({ fields:[{name:'重点发展内容',type:'文本域',required:true,visible:true,prompt:'',maxLength:50},{name:'达成的结果或效果',type:'文本域',required:true,visible:true,prompt:'',maxLength:1000},{name:'完成度打分',type:'打分',required:true,visible:true,prompt:''},{name:'目标达成/未达成原因分析',type:'文本域',required:true,visible:true,prompt:'',maxLength:1000}] });
  const initial = () => ({ id:uid(), name:'', description:'', scope:'全部人员', status:'草稿', steps:{information:true, action:true, commitment:true, review:true}, roles:[{name:'学员', source:'计划所属人', required:true, permissions:[...defaultPermissions]},{name:'直属上级', source:'组织直属上级', required:false, permissions:[...defaultPermissions]},{name:'导师', source:'管理员指定', required:false, permissions:[...defaultPermissions]}], sections:[{kind:'situation',name:'个人现状总结',hint:'',enabled:true,fields:[]},{kind:'competency',name:'能力改进项',hint:'',enabled:true,hideScores:false,fields:[]},{kind:'career',name:'职业发展目标',hint:'',enabled:true,fields:[{name:'主要优势',type:'文本域',required:false,prompt:''},{name:'待发展项',type:'文本域',required:false,prompt:''},{name:'个人发展目标',type:'文本域',required:false,prompt:''}]},{kind:'special',name:'学员自行发展',hint:'',enabled:true,fields:[]}], action:{hint:'', taskTime:false, standard:false, attachment:false, selfComplete:false, nodes:[], form:{fields:[],hint:'',competencyVisible:false,actionFields:[{name:'行动类型',key:'actionType',type:'下拉选择',visible:false,required:false,hint:'',options:[...defaultActionTypes]}],activities:[...defaultActivities],activitySchema:3}}, commitment:{learner:'', mentor:'', required:true}, stageReview:defaultStageReview(), planReview:defaultStageReview() });
  let data = [];
  try { data = JSON.parse(localStorage.getItem(key) || '[]'); if (!Array.isArray(data)) data = []; } catch { data = []; }
  try {
    const examplesKey = 'idp-template-examples-v1';
    if (!localStorage.getItem(examplesKey)) {
      const examples = [
        {name:'通用个人发展计划（示例）',description:'适用于员工制定个人发展目标和行动计划。',scope:'全部人员',status:'已发布',updated:'2026/11/20'},
        {name:'新任管理者发展计划（示例）',description:'用于新任管理者的能力提升与导师辅导。',scope:'指定部门',departments:'管理部门',status:'草稿',updated:'2026/11/18'},
        {name:'专业能力提升计划（示例）',description:'围绕岗位能力差距制定发展行动。',scope:'全部人员',status:'已发布',updated:'2026/11/12'},
        {name:'年度发展计划（示例）',description:'用于展示已停用的历史模板。',scope:'全部人员',status:'已停用',updated:'2026/10/30'}
      ].map(example => Object.assign(initial(), example));
      data.push(...examples);
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem(examplesKey, '1');
    }
  } catch {}
  let screen = 'list', draft = null, section = 'basic', query = '', expandedPlanSection = null, collapsedNodes = new WeakSet(), expandedActionFields = new WeakSet(), actionMoreOpen = false, customSettingsOpen = false, actionTypeOpen = false, competencyLinkOpen = false, activitiesOpen = false, reviewKind = 'stageReview', reviewExpanded = {stageReview:false,planReview:false}, previewMode = 'wizard', previewWindow = null;
  const editingSectionNames = new WeakSet();
  let actionFieldsOpen = false;
  const orgChoices = {部门:['产品部','研发部','市场部','运营部','管理部门'], 岗位:['产品经理','UI设计师','研发工程师','运营专员'], 群组:['新任管理者','核心人才','产品团队']};
  let templateDialog=null, listPage=1, listPageSize=10, appliedQuery='', rolePicker=null;
  let orgOpen=false, orgType='部门', orgSearch='', orgPending=[], orgSelected=[], scopeName='', scopeType='', scopeChecked=[];
  const save = () => localStorage.setItem(key, JSON.stringify(data));
  const btn = (label,action,payload='',kind='') => `<button class="btn ${kind}" data-action="template-${action}"${payload !== '' ? ` data-payload="${esc(payload)}"` : ''}>${esc(label)}</button>`;
  const input = (label, prop, value, placeholder = '', extra = '') => `<label class="tpl-field"><span>${label}</span><input class="field" data-template="${prop}" value="${esc(value)}" placeholder="${placeholder}" ${extra}></label>`;
  const checkbox = (label,path,checked, disabled=false) => `<label class="tpl-check"><input type="checkbox" data-template-check="${path}" ${checked?'checked':''} ${disabled?'disabled':''}>${label}</label>`;
  const typeLabel = value => ({'文本框':'单行文本','文本域':'多行文本'}[value] || value);
  const options = (values, current) => values.map(v => `<option value="${esc(v)}" ${typeLabel(v)===typeLabel(current)?'selected':''}>${esc(typeLabel(v))}</option>`).join('');
  const flowNavs = [['form','计划信息表单',()=>true],['action','行动计划',()=>!!draft.steps.action],['commitment','签署计划承诺',()=>!!draft.steps.commitment],['review','计划回顾',()=>draft.steps.review !== false]];
  const showNotice = message => { templateDialog={message}; };
  function templateDialogView() { if (!templateDialog) return ''; return `<div class="overlay"><section class="modal narrow confirm-dialog" role="dialog" aria-modal="true" aria-label="提示"><div class="modal-head">提示<button class="modal-close" data-action="template-dialog-cancel" aria-label="关闭">×</button></div><div class="modal-body"><p>${esc(templateDialog.message)}</p></div><div class="modal-foot">${templateDialog.action ? btn('取消','dialog-cancel') : ''}${btn('确定','dialog-confirm','','primary')}</div></section></div>`; }
  function list() {
    const filtered=data.filter(t=>t.name.toLowerCase().includes(appliedQuery.toLowerCase()));
    const pages=Math.max(1,Math.ceil(filtered.length/listPageSize));
    listPage=Math.min(listPage,pages);
    const shown=filtered.slice((listPage-1)*listPageSize,listPage*listPageSize);
    const pagesToShow=Array.from({length:pages},(_,i)=>i+1).filter(n=>n===1 || n===pages || Math.abs(n-listPage)<=1);
    const pager=pagesToShow.map((n,i)=>`${i && n-pagesToShow[i-1]>1?'<span class="page-ellipsis">…</span>':''}<button type="button" class="page-btn ${n===listPage?'is-active':''}" data-action="template-page" data-payload="${n}" ${n===listPage?'aria-current="page"':''}>${n}</button>`).join('');
    return `<div class="template-list"><div class="tpl-list-filter"><label>模板名称 <input class="field" data-template-query value="${esc(query)}" placeholder="请输入模板名称"></label>${btn('查询','search','','primary')}${btn('重置','reset')}</div><div class="mentor-toolbar">${btn('新建模板','new','','primary')}</div><table class="settings-mini-table"><thead><tr><th>模板名称</th><th>适用范围</th><th>状态</th><th>更新时间</th><th>操作</th></tr></thead><tbody>${shown.length ? shown.map(t=>`<tr><td><strong>${esc(t.name)}</strong></td><td>${esc(t.scope==='指定部门'?'指定组织':t.scope)}</td><td><span class="tpl-status ${t.status==='已发布'?'published':''}">${esc(t.status)}</span></td><td>${esc(t.updated || '—')}</td><td><div class="tpl-actions">${btn('编辑','edit',t.id,'text')}${btn('复制','copy',t.id,'text')}${btn(t.status==='已发布'?'停用':'删除',t.status==='已发布'?'disable':'delete',t.id,'text')}</div></td></tr>`).join('') : `<tr><td colspan="5" class="tpl-empty">${appliedQuery?'没有找到匹配的模板':'暂无模板'}</td></tr>`}</tbody></table><div class="pagination tpl-pagination"><span>共 ${filtered.length} 条</span><button type="button" class="page-btn" data-action="template-page" data-payload="${listPage-1}" ${listPage===1?'disabled':''} aria-label="上一页">‹</button>${pager}<button type="button" class="page-btn" data-action="template-page" data-payload="${listPage+1}" ${listPage===pages?'disabled':''} aria-label="下一页">›</button><select class="pager-select" data-template-page-size aria-label="每页条数">${[10,20,50].map(n=>`<option value="${n}" ${n===listPageSize?'selected':''}>${n}条/页</option>`).join('')}</select><label>前往 <input class="page-input" type="number" min="1" max="${pages}" value="${listPage}" data-template-page-jump aria-label="前往页码"> 页</label></div></div>${templateDialogView()}`;
  }

  function scopeOrganizations() {
    const selected=draft.organizations ||= (draft.departments || '').split(/[,，]/).map(name=>name.trim()).filter(Boolean).map(name=>({type:'部门',name}));
    return `<div class="tpl-scope"><div class="tpl-scope-filter"><label>组织名称 <input class="field" data-scope-name value="${esc(scopeName)}" placeholder="请输入"></label><label>组织类型 <select class="field" data-scope-type><option value="">全部</option>${Object.keys(orgChoices).map(type=>`<option ${scopeType===type?'selected':''}>${type}</option>`).join('')}</select></label>${btn('查询','scope-search','','primary')}${btn('重置','scope-reset')}</div><div class="tpl-scope-toolbar">${btn('选择组织','org-open','','primary')}${btn('移除','scope-remove')}</div><table class="settings-mini-table"><thead><tr><th></th><th>组织类型</th><th>组织名称</th><th>操作</th></tr></thead><tbody>${selected.map((item,i)=>({item,i})).filter(({item})=>item.name.includes(scopeName) && (!scopeType || item.type===scopeType)).map(({item,i})=>`<tr><td><input type="checkbox" data-scope-check="${i}" ${scopeChecked.includes(i)?'checked':''} aria-label="选择${esc(item.name)}"></td><td>${esc(item.type)}</td><td>${esc(item.name)}</td><td>${btn('移除','org-remove',i,'text')}</td></tr>`).join('') || '<tr><td colspan="4" class="tpl-empty">暂无已选组织</td></tr>'}</tbody></table></div>`;
  }
  function orgDialog() {
    const shown=(orgChoices[orgType] || []).filter(name=>name.includes(orgSearch));
    return `<div class="tpl-org-overlay"><div class="tpl-org-dialog" role="dialog" aria-modal="true" aria-labelledby="tpl-org-title"><div class="modal-head"><span id="tpl-org-title">选择组织</span><button class="modal-close" data-action="template-org-cancel" aria-label="关闭">×</button></div><div class="tpl-org-body"><div class="tpl-org-source">${Object.keys(orgChoices).map(type=>`<section class="tpl-org-category"><button type="button" class="tpl-org-category-title" data-action="template-org-type" data-payload="${type}" aria-expanded="${orgType===type}"><span>${type}</span><span aria-hidden="true">${orgType===type?'⌃':'⌄'}</span></button>${orgType===type?`<div class="tpl-org-category-body"><label class="tpl-org-search"><input class="field" aria-label="搜索${type}" data-org-search value="${esc(orgSearch)}" placeholder="搜索"></label><div class="tpl-org-items">${shown.map(name=>{const value=`${type}:${name}`;return `<label class="tpl-org-item"><input type="checkbox" data-org-pending="${esc(value)}" ${orgPending.includes(value)?'checked':''}>${esc(name)}</label>`;}).join('') || '<div class="tpl-empty">暂无匹配组织</div>'}</div></div>`:''}</section>`).join('')}</div><div class="tpl-org-transfer">${btn('移入 ›','org-add','','primary')}${btn('‹ 移出','org-unselect')}</div><div class="tpl-org-result"><div class="tpl-org-result-head"><strong>已选择（${orgSelected.length}）</strong>${btn('移除全部','org-clear','','text')}</div><div class="tpl-org-result-label">名称</div><div class="tpl-org-items">${orgSelected.map((item,i)=>`<label class="tpl-org-item"><input type="checkbox" data-org-selected="${i}" ${orgPending.includes(`selected:${i}`)?'checked':''}>[${esc(item.type)}] ${esc(item.name)}</label>`).join('') || '<div class="tpl-empty">暂无已选组织</div>'}</div></div></div><div class="modal-foot">${btn('取消','org-cancel')}${btn('确定','org-confirm','','primary')}</div></div></div>`;
  }
  function basic() { return `<h2>基本信息</h2><div class="tpl-form">${input('模板名称 <em>*</em>','name',draft.name,'请输入模板名称','maxlength="40"')}<label class="tpl-field"><span>模板说明</span><textarea class="description" data-template="description" maxlength="300" placeholder="请输入模板用途">${esc(draft.description)}</textarea></label><label class="tpl-field"><span>开放范围</span><select class="field" data-template="scope"><option value="全部人员" ${draft.scope==='全部人员'?'selected':''}>全部人员</option><option value="指定部门" ${draft.scope!=='全部人员'?'selected':''}>指定组织</option></select></label></div>${draft.scope==='指定部门'?scopeOrganizations():''}${orgOpen?orgDialog():''}`; }
  function flow() {
    const rows=[['计划信息','填写人员、发展目标和其他计划信息','form','information',true],['具体行动计划','制定发展任务并跟进进展','action','action',!!draft.steps.action],['签署计划承诺','设置学员和导师的计划承诺及签署要求','commitment','commitment',!!draft.steps.commitment],['计划回顾','设置阶段总结与计划回顾的填写内容','review','review',draft.steps.review !== false]];
    return `<h2>流程环节</h2><p class="tpl-intro">选择创建和执行计划时需要的环节。</p><div class="tpl-flow-list">${rows.map(([label,description,id,step,enabled])=>`<div><strong>${label}</strong><span>${description}</span>${checkbox('显示',`steps.${step}`,enabled,id==='form')}<button type="button" class="btn text tpl-flow-config" data-action="template-section" data-payload="${id}" ${enabled?'':'disabled'} aria-label="配置${label}">配置</button></div>`).join('')}</div>`;
  }
  function commitment() { const c=draft.commitment; const field=(label,key,placeholder) => `<label class="tpl-field"><span>${label}</span><span class="tpl-commit-input"><textarea class="description" data-template="commitment.${key}" maxlength="50" placeholder="${esc(placeholder)}">${esc(c[key] || '')}</textarea><span class="tpl-commit-count">${(c[key] || '').length}/50</span></span></label>`; return `<h2>签署计划承诺</h2><p class="tpl-intro">设置学员和导师的承诺内容，以及开始计划前的签署要求。</p><div class="tpl-form">${field('学员承诺模板','learner','个人   自己')}${field('导师承诺模板','mentor','在计划内，尽我的能力在工作中辅助你完成计划\n有问题随时找我，我会耐心给你解答\n我愿意每天抽出一个小时来辅导')}<div class="tpl-field"><span>是否必须签署承诺才能开始计划</span><div class="tpl-check-row"><label class="tpl-check"><input type="radio" name="tpl-commit-required" data-template-radio="commitment.required" value="true" ${c.required !== false ? 'checked' : ''}>是</label><label class="tpl-check"><input type="radio" name="tpl-commit-required" data-template-radio="commitment.required" value="false" ${c.required === false ? 'checked' : ''}>否</label></div></div></div>`; }
  const personDetails = () => window.IDP_STUDENT_DATA?.rolePersonDetails || {};
  function assignedPeople(role) { return Array.isArray(role.assignedPerson) ? role.assignedPerson : role.assignedPerson ? [role.assignedPerson] : []; }
  function rolePeopleTable(role,index) {
    const people=assignedPeople(role), details=personDetails();
    return `<div class="tpl-role-people"><div class="tpl-role-people-toolbar">${btn('选择人员','role-picker-open',index,'primary')}</div><table class="settings-mini-table"><thead><tr><th>工号</th><th>姓名</th><th>部门</th><th>岗位</th><th>操作</th></tr></thead><tbody>${people.length ? people.map((name,j)=>`<tr><td>${esc(details[name]?.employeeId || '—')}</td><td>${esc(name)}</td><td>${esc(details[name]?.department || '—')}</td><td>${esc(details[name]?.position || '—')}</td><td>${btn('移除','role-person-remove',`${index}:${j}`,'text')}</td></tr>`).join('') : '<tr><td colspan="5" class="tpl-empty">暂无已选人员</td></tr>'}</tbody></table></div>`;
  }
  function rolePickerView() {
    if(!rolePicker) return '';
    const p=rolePicker, details=personDetails(), all=Object.keys(details), groups=[...new Set(all.map(name=>details[name][p.category==='岗位'?'position':'department']).filter(Boolean))];
    const visible=all.filter(name=>p.category!=='群组' && !p.selected.includes(name) && (!p.group || details[name][p.category==='岗位'?'position':'department']===p.group) && (!p.appliedQuery || `${name} ${details[name].employeeId || ''} ${details[name].username || ''}`.toLowerCase().includes(p.appliedQuery.toLowerCase())));
    const row=(name,side)=>`<label class="picker-row ${side==='chosen'?'selected':''}"><input type="checkbox" data-role-picker-check="${side}" value="${esc(name)}" ${(side==='available'?p.available:p.chosen).includes(name)?'checked':''} aria-label="选择 ${esc(name)}"><span>${esc(details[name]?.employeeId || '—')}</span><span>${esc(name)}</span>${side==='available'?`<span title="${esc(details[name]?.department || '—')}">${esc(details[name]?.department || '—')}</span>`:''}</label>`;
    return `<div class="picker-mask tpl-role-picker-mask"><aside class="picker-drawer" role="dialog" aria-modal="true" aria-label="选择人员"><header class="picker-header"><strong>选择人员</strong><button class="modal-close" data-action="template-role-picker-cancel" aria-label="关闭">×</button></header><div class="picker-layout"><aside class="picker-sidebar">${['部门','岗位','群组'].map(type=>`<section class="picker-category"><button type="button" class="picker-category-title" data-action="template-role-picker-category" data-payload="${type}" aria-expanded="${p.category===type}">${type}<span>${p.category===type?'⌃':'⌄'}</span></button>${p.category===type?`<div class="picker-category-content">${type==='群组'?'<div class="picker-unavailable">暂无群组</div>':`<button type="button" class="picker-department ${!p.group?'active':''}" data-action="template-role-picker-group" data-payload="">全部${type}</button>${groups.map(group=>`<button type="button" class="picker-department ${p.group===group?'active':''}" data-action="template-role-picker-group" data-payload="${esc(group)}">${esc(group)}</button>`).join('')}`}</div>`:''}</section>`).join('')}</aside><main class="picker-main"><div class="picker-search"><input class="field" data-role-picker-query value="${esc(p.query)}" placeholder="工号/姓名" aria-label="搜索人员">${btn('查询','role-picker-search','','primary')}</div><div class="picker-transfer"><section class="picker-list"><header>待选人员（${visible.length}）</header><div class="picker-columns"><span></span><span>工号</span><span>姓名</span><span>部门</span></div><div class="picker-list-body">${visible.map(name=>row(name,'available')).join('') || '<div class="picker-empty">暂无数据</div>'}</div></section><div class="picker-actions">${btn('移入 ›','role-picker-add','','primary')}${btn('‹ 移出','role-picker-remove')}</div><section class="picker-list"><header>已选择（${p.selected.length}）${btn('移除全部','role-picker-clear','','text')}</header><div class="picker-columns selected"><span></span><span>工号</span><span>姓名</span></div><div class="picker-list-body">${p.selected.map(name=>row(name,'chosen')).join('') || '<div class="picker-empty">暂无数据</div>'}</div></section></div></main></div><footer class="picker-foot">${btn('取消','role-picker-cancel')}${btn('确定','role-picker-confirm','','primary')}</footer></aside></div>`;
  }
  function roles() { return `<div class="tpl-heading-row"><div><h2>辅导角色</h2></div>${btn('添加角色','role-add','','primary')}</div><div class="tpl-role-list">${draft.roles.map((r,i)=> i===0 ? '' : `<section class="tpl-role"><div class="tpl-role-top"><input class="field tpl-role-name" data-template="roles.${i}.name" value="${esc(r.name)}" aria-label="角色名称">${btn('删除','role-remove',i,'text')}</div><div class="tpl-role-settings"><label>人员来源 <select class="field" data-template="roles.${i}.source">${options(['管理员指定','学员选择'],r.source)}<option value="组织直属上级" ${r.source==='组织直属上级' || r.source==='隶属上级'?'selected':''}>隶属上级</option></select></label>${checkbox('必须添加',`roles.${i}.required`,r.required)}</div>${r.source==='管理员指定' ? rolePeopleTable(r,i) : ''}</section>`).join('')}</div>${rolePickerView()}`; }

  function sectionKind(item) { return item.kind || ({'个人现状总结':'situation','胜任力改进项':'competency','能力改进项':'competency','职业发展目标':'career','我的特别改进项':'special','学员自行发展':'special'}[item.name] || 'custom'); }
  const fieldPrompt = (label, path, value, maxLength = 500, placeholder = `请输入${label}`) => `<textarea class="field tpl-plan-prompt" data-template="${path}" rows="1" ${maxLength ? `maxlength="${maxLength}"` : ''} aria-label="${label}" placeholder="${placeholder}">${esc(value || '')}</textarea>`;
  const fieldCheck = (label, path, checked, attributes = '') => `<input type="checkbox" data-template-check="${path}" aria-label="${esc(label)}" ${checked?'checked':''} ${attributes}>`;
  function editorDisclosure(label, action, expanded, panelId, payload = '') {
    return `<button type="button" class="tpl-plan-disclosure" data-action="template-${action}" ${payload!=='' ? `data-payload="${payload}"` : ''} aria-expanded="${expanded}" aria-controls="${panelId}" aria-label="${expanded?'收起':'展开'}${esc(label)}">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.5 6.5 3.5 3.5 3.5-3.5"/></svg>
    </button>`;
  }

  function planFieldTable(item, index, kind) {
    const competency = kind === 'competency';
    const editable = kind !== 'career';
    const path = `sections.${index}`;
    const heading = competency ? '标记能力项下的栏目' : '栏目下的字段';
    const score = competency ? `<tr>
      <th scope="row">能力打分</th><td>分数（0–100）和打分理由</td><td>—</td>
      <td>${fieldCheck('显示能力打分',`${path}.hideScores`,!item.hideScores,'role="switch" data-template-invert')}</td>
      <td>${fieldCheck('能力打分必填',`${path}.scoreRequired`,!!item.scoreRequired,item.hideScores?'disabled':'')}</td><td></td>
    </tr>` : '';
    const rows = (item.fields || []).map((field, fieldIndex) => {
      const fieldPath = `${path}.fields.${fieldIndex}`;
      const fieldLabel = field.name || `字段 ${fieldIndex + 1}`;
      const types = ['文本框','文本域'];
      if (field.type && !types.some(type => typeLabel(type) === typeLabel(field.type))) types.push(field.type);
      const typePicker = `<div class="tpl-plan-type" role="group" aria-label="${esc(fieldLabel)}的类型">${types.map(type => `<label class="tpl-check">
        <input type="radio" name="${fieldPath}.type" data-template="${fieldPath}.type" value="${esc(type)}" ${typeLabel(type)===typeLabel(field.type)?'checked':''}>${esc(typeLabel(type))}
      </label>`).join('')}</div>`;
      return `<tr>
        <td><input class="field" data-template="${fieldPath}.name" value="${esc(field.name)}" maxlength="20" aria-label="字段名称" placeholder="请输入字段名称"></td>
        <td>${fieldPrompt('字段提示语',`${fieldPath}.prompt`,field.prompt)}</td>
        <td>${editable ? typePicker : '多行文本'}</td>
        ${competency ? `<td>${fieldCheck(`显示${fieldLabel}`,`${fieldPath}.visible`,field.visible!==false,'role="switch"')}</td>` : ''}
        <td>${fieldCheck(`${fieldLabel}必填`,`${fieldPath}.required`,!!field.required,competency && field.visible===false?'disabled':'')}</td>
        ${editable ? `<td>${btn('删除','field-remove',`${index}:${fieldIndex}`,'text')}</td>` : ''}
      </tr>`;
    }).join('');
    return `<div class="tpl-plan-fields">
      <h3 id="tpl-plan-fields-${index}">${heading}</h3>
      <div class="tpl-plan-table-scroll">
        <table class="tpl-plan-table${competency?' is-competency':''}" aria-labelledby="tpl-plan-fields-${index}">
          <thead><tr>
            <th scope="col" class="tpl-plan-name-col">字段名称</th><th scope="col">字段提示语</th>
            <th scope="col" class="tpl-plan-type-col">字段类型</th>
            ${competency ? '<th scope="col" class="tpl-plan-option-col">是否显示</th>' : ''}
            <th scope="col" class="tpl-plan-option-col">必填</th>
            ${editable ? '<th scope="col" class="tpl-plan-action-col">操作</th>' : ''}
          </tr></thead>
          <tbody>${score}${rows}</tbody>
        </table>
      </div>
      ${editable ? btn('＋ 新增字段','field-add',index,'add-field') : ''}
    </div>`;
  }

  function planInformationSection(item, index) {
    const kind = sectionKind(item);
    const competency = kind === 'competency';
    const custom = kind === 'custom';
    const expanded = expandedPlanSection === item;
    const editingName = editingSectionNames.has(item);
    const path = `sections.${index}`;
    const label = esc(item.name || '栏目');
    const settings = competency ? `
      <div class="tpl-plan-setting"><span>标记设置</span><div class="tpl-plan-mark-options">
        ${checkbox('允许标记能力项',`${path}.allowCompetencyMarking`,item.allowCompetencyMarking!==false)}
        ${checkbox('标记能力项自动作为行动计划名称',`${path}.autoActionName`,!!item.autoActionName)}
      </div></div>
      <label class="tpl-plan-setting"><span>已标记区域标题</span>
        <input class="field" data-template="${path}.markedTitle" value="${esc(item.markedTitle ?? '已标记的能力项')}" maxlength="20" placeholder="请输入已标记区域标题">
      </label>` : `<label class="tpl-plan-setting">
        <span>栏目提示语</span>${fieldPrompt('栏目提示语',`${path}.hint`,item.hint)}
      </label>`;
    return `<section class="tpl-form-section${expanded?' is-expanded':''}" data-section-index="${index}">
      <div class="tpl-plan-section-row${expanded || editingName?' is-editing':''}">
        <button type="button" class="tpl-drag-handle" draggable="true" data-section-drag="${index}" aria-label="拖动排序：${label}" title="拖动排序，也可使用方向键">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="6" cy="4" r="1"/><circle cx="10" cy="4" r="1"/><circle cx="6" cy="8" r="1"/><circle cx="10" cy="8" r="1"/><circle cx="6" cy="12" r="1"/><circle cx="10" cy="12" r="1"/></svg>
        </button>
        ${expanded || editingName ? `<input class="field tpl-plan-section-name" data-template="${path}.name" value="${esc(item.name)}" maxlength="20" aria-label="栏目名称" placeholder="请输入栏目名称">` : `<strong class="tpl-plan-section-title">${esc(item.name || '未命名栏目')}</strong>`}
        <div class="tpl-plan-section-actions">
          ${!expanded || editingName ? btn(editingName?'完成':'编辑',editingName?'section-name-finish':'section-name-edit',index,'text') : ''}
          ${custom ? btn('删除','section-remove',index,'text') : ''}
          ${checkbox('显示',`${path}.enabled`,item.enabled)}
          ${competency ? checkbox('必填',`${path}.required`,!!item.required,item.enabled===false) : ''}
          ${kind!=='situation' ? editorDisclosure(item.name || '栏目','section-toggle',expanded,`tpl-plan-section-${index}`,index) : ''}
        </div>
      </div>
      ${kind!=='situation' ? `<div id="tpl-plan-section-${index}" class="tpl-plan-section-body" ${expanded?'':'hidden'}>
        ${expanded ? settings + (kind!=='special' ? planFieldTable(item,index,kind) : '') : ''}
      </div>` : ''}
    </section>`;
  }

  function form() {
    return `<h2>计划信息表单</h2>
      <div class="tpl-sections">${draft.sections.map(planInformationSection).join('')}</div>
      ${btn('添加栏目','section-add','','primary tpl-plan-add-section')}`;
  }
  function actionFieldsTable(titleId, rows) {
    return `<div class="tpl-plan-table-scroll">
      <table class="tpl-plan-table tpl-action-fields-table" aria-labelledby="${titleId}">
        <thead><tr>
          <th scope="col" class="tpl-plan-name-col">字段名称</th><th scope="col">字段提示语</th>
          <th scope="col" class="tpl-action-field-type">字段类型</th>
          <th scope="col" class="tpl-action-field-check">显示</th><th scope="col" class="tpl-action-field-check">必填</th>
          <th scope="col" class="tpl-action-field-operations">操作</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  }

  function actionFieldRow(field, {path,label,types,promptKey,promptLimit,actions}) {
    return `<tr>
      <td><input class="field" data-template="${path}.name" value="${esc(field.name)}" maxlength="20" placeholder="请输入字段名称" aria-label="字段名称"></td>
      <td>${fieldPrompt('字段提示语',`${path}.${promptKey}`,field[promptKey],promptLimit)}</td>
      <td><select class="field" data-template="${path}.type" aria-label="字段类型">${options(types,field.type)}</select></td>
      <td>${fieldCheck(`显示${label}`,`${path}.visible`,field.visible!==false,'role="switch"')}</td>
      <td>${fieldCheck(`${label}必填`,`${path}.required`,!!field.required,field.visible===false?'disabled':'')}</td>
      <td>${actions}</td>
    </tr>`;
  }

  function selfStudyFields(config) {
    const fixed = [
      ['关键行动计划/执行措施','instructions','多行文本'], ['任务时间','time','日期'],
      ['完成标准','standard','多行文本'], ['附件','attachment','附件']
    ];
    const fixedRows = fixed.map(([label,key,type]) => {
      const visible = config[key+'Visible'] !== false;
      return `<tr>
        <th scope="row">${label}</th><td>—</td><td>${type}</td>
        <td>${fieldCheck(`显示${label}`,`action.form.${key}Visible`,visible,'role="switch"')}</td>
        <td>${fieldCheck(`${label}必填`,`action.form.${key}Required`,!!config[key+'Required'],visible?'':'disabled')}</td><td></td>
      </tr>`;
    }).join('');
    const customRows = (config.fields || []).map((field,i) => actionFieldRow(field, {
      path:`action.form.fields.${i}`, label:field.name || `自定义字段 ${i+1}`,
      types:['单行文本','多行文本'], promptKey:'prompt', promptLimit:null,
      actions:`<div class="tpl-actions">${btn('上移','task-field-up',i,'text')}${btn('下移','task-field-down',i,'text')}${btn('删除','task-field-remove',i,'text')}</div>`
    })).join('');
    const rows = `<tr><th scope="row">任务名称</th><td>—</td><td>单行文本</td><td>—</td><td><input type="checkbox" checked disabled aria-label="任务名称必填"></td><td></td></tr>
      ${fixedRows}${customRows}`;
    return `<div class="tpl-action-task-body">
      <label class="tpl-action-prompt"><span>自学任务提示语</span>${fieldPrompt('自学任务提示语','action.form.hint',config.hint,null)}</label>
      ${actionFieldsTable('tpl-action-task-title',rows)}
      ${btn('＋ 新增字段','task-field-add','','add-field')}
    </div>`;
  }

  function actionCustomField(field, index) {
    const path = `action.form.actionFields.${index}`;
    const label = field.name || `自定义字段 ${index+1}`;
    const row = actionFieldRow(field, {
      path, label, types:['下拉选择','文本框','文本域'], promptKey:'hint', promptLimit:500,
      actions:btn('删除','action-field-remove',index,'text')
    });
    if (field.type !== '下拉选择') return row;
    return `${row}<tr class="tpl-action-option-row"><td colspan="6">
      <div class="tpl-action-options" role="group" aria-label="${esc(label)}的下拉选项">
        <div class="tpl-action-option-heading"><strong>下拉选项</strong>${btn('＋ 添加选项','type-option-add',index,'text')}</div>
        ${field.options?.length ? `<div class="tpl-action-option-list">${field.options.map((value,j)=>`<div class="tpl-action-option">
          <input class="field" data-template="${path}.options.${j}" value="${esc(value)}" maxlength="30" placeholder="请输入选项名称" aria-label="下拉选项">
          <button type="button" class="btn text" data-action="template-type-option-remove" data-payload="${index}:${j}" aria-label="删除选项 ${esc(value || String(j+1))}">删除</button>
        </div>`).join('')}</div>` : ''}
      </div>
    </td></tr>`;
  }

  function action() {
    const a = draft.action;
    const c = a.form;
    const group = (title, content, toggle) => `<section class="tpl-action-group${toggle?.expanded?' is-expanded':''}">
      <div class="tpl-action-group-head">
        <h3 ${toggle ? `id="${toggle.panelId}-title"` : ''}>${title}</h3>
        ${toggle ? editorDisclosure(title,toggle.action,toggle.expanded,toggle.panelId) : ''}
      </div>
      <div class="tpl-action-group-body" ${toggle ? `id="${toggle.panelId}" ${toggle.expanded?'':'hidden'}` : ''}>${content}</div>
    </section>`;
    const content = group('行动计划内容', `
      <div class="tpl-action-config-row"><strong>行动计划名称</strong><span>单行文本 · 必填</span></div>
      <div class="tpl-action-config-row tpl-action-link${competencyLinkOpen?' is-expanded':''}">
        <div class="tpl-action-config-title">
          <strong>关联能力项</strong>
          ${checkbox('显示','action.form.competencyVisible',c.competencyVisible===true)}
          ${checkbox('必填','action.form.competencyRequired',!!c.competencyRequired,c.competencyVisible!==true)}
          ${editorDisclosure('关联能力项设置','competency-link-toggle',competencyLinkOpen,'tpl-action-link-settings')}
        </div>
        <div id="tpl-action-link-settings" ${competencyLinkOpen?'':'hidden'}>
          ${competencyLinkOpen ? `<label class="tpl-action-prompt"><span>字段提示语</span>${fieldPrompt('字段提示语','action.form.competencyHint',c.competencyHint)}</label>` : ''}
        </div>
      </div>
      <div class="tpl-action-config-row"><strong>学习周期</strong><span>日期范围</span></div>
      <label class="tpl-action-prompt"><span>行动计划提示语</span>${fieldPrompt('行动计划提示语','action.hint',a.hint,null,'请输入行动计划填写提示')}</label>
    `);
    const custom = group('自定义字段', actionFieldsOpen ? `
      ${c.actionFields.length ? actionFieldsTable('tpl-action-custom-fields-title',c.actionFields.map(actionCustomField).join('')) : ''}
      ${btn('＋ 新增字段','action-field-add','','add-field')}
    ` : '', {action:'action-fields-toggle',expanded:actionFieldsOpen,panelId:'tpl-action-custom-fields'});
    const activities = group('培养活动', `
      <div class="tpl-action-activity-picker">
        ${defaultActivities.map(activity=>`<label class="tpl-check"><input type="checkbox" data-template-activity="${activity}" ${c.activities.includes(activity)?'checked':''}>${activity}</label>`).join('')}
      </div>
      ${c.activities.includes('自学') ? `<div class="tpl-action-self-study${customSettingsOpen?' is-expanded':''}">
        <div class="tpl-plan-section-row"><h4 id="tpl-action-task-title">自学任务字段</h4>
          ${editorDisclosure('自学任务字段','custom-settings',customSettingsOpen,'tpl-action-self-study-fields')}
        </div>
        <div id="tpl-action-self-study-fields" ${customSettingsOpen?'':'hidden'}>${customSettingsOpen ? selfStudyFields(c) : ''}</div>
      </div>` : ''}
      ${c.activities.includes('课程') ? `<div class="tpl-action-course-rule">${checkbox('允许学员手动标记课程任务完成','action.selfComplete',a.selfComplete)}</div>` : ''}
    `);
    return `<h2>行动计划表单</h2>
      ${!draft.steps.action?'<p class="tpl-note">流程中尚未显示具体行动计划。</p>':''}
      ${a.legacyFormsDiffer ? '<p class="tpl-note">原模板中各子节点的任务字段配置不同，当前表单以第一个自定义任务的配置为基础，请核对后保存；原配置仍保留在模板数据中。</p>' : ''}
      <div class="tpl-action-layout">${content}${custom}${activities}</div>`;
  }
  function review() {
    const group = (key,title) => {
      const fields=draft[key].fields, expanded=reviewExpanded[key];
      return `<section class="tpl-review-group"><div class="tpl-review-group-head"><h3>${title}</h3><div class="tpl-actions">${btn(`预览${title}`,'review-preview',key,'text')}<button type="button" class="btn text" data-action="template-review-toggle" data-payload="${key}" aria-expanded="${expanded}">${expanded?'收起字段':'配置字段'}</button></div></div>${expanded ? `<div class="tpl-review-group-body"><div class="tpl-review-fields">${fields.map((f,i)=>`<section class="tpl-form-section tpl-review-field"><div class="tpl-field-controls"><input class="field" data-template="${key}.fields.${i}.name" value="${esc(f.name)}" maxlength="30" placeholder="请输入字段名称" aria-label="${title}字段名称"><select class="field" data-template="${key}.fields.${i}.type" aria-label="${esc(f.name || '字段')}类型" ${f.type==='打分'?'disabled':''}>${options(f.type==='打分'?['打分']:['文本框','文本域'],f.type)}</select>${checkbox('显示',`${key}.fields.${i}.visible`,f.visible !== false)}${checkbox('必填',`${key}.fields.${i}.required`,!!f.required,f.visible===false)}<div class="tpl-actions">${btn('上移','review-field-up',`${key}:${i}`,'text')}${btn('下移','review-field-down',`${key}:${i}`,'text')}${btn('删除','review-field-remove',`${key}:${i}`,'text')}</div></div><label class="tpl-hint">字段提示语 <textarea class="description tpl-field-prompt" data-template="${key}.fields.${i}.prompt" placeholder="请输入字段提示语">${esc(f.prompt || '')}</textarea></label></section>`).join('')}</div>${btn('＋ 新增字段','review-field-add',key,'add-field')}</div>` : ''}</section>`;
    };
    return `<div class="tpl-heading-row"><div><h2>计划回顾</h2><p class="tpl-intro">分别设置阶段总结和计划总结的字段。</p></div></div><div class="tpl-review-groups">${group('stageReview','阶段总结')}${group('planReview','计划总结')}</div>`;
  }
  function editor() {
    const content={basic,flow,roles,form,action,review,commitment}[section]();
    const navButton=(id,label)=>`<button type="button" class="${section===id?'active':''}" data-action="template-section" data-payload="${id}" ${section===id?'aria-current="page"':''}>${label}</button>`;
    const children=flowNavs.map(([id,label,isEnabled])=>{const enabled=isEnabled();return `<button type="button" class="tpl-nav-child ${section===id?'active':''}" data-action="template-section" data-payload="${id}" ${section===id?'aria-current="page"':''} ${enabled?'':'disabled'}><span>${label}</span>${enabled?'':'<span class="tpl-nav-disabled">未显示</span>'}</button>`;}).join('');
    const pageClass = {basic:'tpl-editor-basic',form:'tpl-editor-plan-information',action:'tpl-editor-action'}[section] || '';
    const status = data.some(item=>item.id===draft.id) ? `<span class="tpl-status">${esc(draft.status)}</span>` : '';
    return `<div class="tpl-editor ${pageClass}"><header class="tpl-editor-head"><div><button class="tpl-back" data-action="template-list" aria-label="返回模板列表">←&nbsp; 返回</button><strong>${draft.name ? esc(draft.name) : '新建模板'}</strong>${status}</div><div>${btn('学员端预览','preview')}${btn('取消','list')}${btn('保存草稿','save','','primary')}${btn('发布','publish','','primary')}</div></header><div class="tpl-editor-body"><nav class="tpl-nav" aria-label="模板配置">${navButton('basic','基本信息')}${navButton('roles','辅导角色')}<div class="tpl-nav-group">${navButton('flow','流程环节')}<div class="tpl-nav-children" role="group" aria-label="流程环节设置">${children}</div></div></nav><main class="tpl-content">${content}</main></div></div>${templateDialogView()}`;
  }
  function set(path,value) { let parts=path.split('.'), obj=draft; if(parts[0]==='sections' && parts[2]==='name') { const item=draft.sections[Number(parts[1])]; if(!item.kind) item.kind=sectionKind(item); } for(const part of parts.slice(0,-1)) obj=obj[part]; obj[parts.at(-1)]=value; }
  function commit(publish) { Object.assign(draft.roles[0], {name:'学员',source:'计划所属人',required:true}); if (!draft.name.trim()) { section='basic'; showNotice('请输入模板名称'); return; } if (draft.roles.some(r=>!r.name.trim()) || new Set(draft.roles.map(r=>r.name.trim())).size !== draft.roles.length) { section='roles'; showNotice('角色名称不能为空或重复'); return; } if (draft.steps.action && draft.action.form.actionFields.some(f=>!String(f.name || '').trim())) { section='action'; actionFieldsOpen=true; showNotice('请填写自定义字段名称'); return; } if (draft.steps.action && draft.action.form.actionFields.some(f=>f.visible !== false && f.type==='下拉选择' && (!(f.options || []).length || f.options.some(v=>!v.trim()) || new Set(f.options.map(v=>v.trim())).size!==f.options.length))) { section='action'; actionFieldsOpen=true; showNotice('请填写不重复的下拉选项'); return; } if (draft.steps.action && draft.action.form.activities.includes('自学') && (draft.action.form.fields || []).some(f=>!f.name.trim())) { section='action'; activitiesOpen=true; customSettingsOpen=true; (draft.action.form.fields || []).filter(f=>!f.name.trim()).forEach(f=>expandedActionFields.add(f)); showNotice('请填写自定义字段名称'); return; } for(const [key,label] of [['stageReview','阶段总结'],['planReview','计划回顾']]) { if (draft.steps.review !== false && draft[key].fields.some(f=>!f.name.trim())) { section='review'; reviewKind=key; reviewExpanded[key]=true; showNotice(`请填写${label}字段名称`); return; } } if (draft.sections.some(s=>!s.name.trim() || s.fields.some(f=>!f.name.trim()))) { section='form'; showNotice('请填写栏目和字段名称'); return; } draft.sections.filter(item=>sectionKind(item)==='career').forEach(item=>item.fields.forEach(field=>{field.type='文本域';})); draft.roles.forEach(role => { role.permissions = [...defaultPermissions]; }); draft.status=publish?'已发布':'草稿'; draft.updated=new Date().toLocaleDateString('zh-CN'); const index=data.findIndex(x=>x.id===draft.id); if(index<0) data.unshift(structuredClone(draft)); else data[index]=structuredClone(draft); save(); screen='list'; }
  window.addEventListener('message', event => { if (previewWindow && event.source === previewWindow && event.data?.type === 'idp-template-preview-ready' && (event.origin === location.origin || (location.protocol === 'file:' && event.origin === 'null'))) previewWindow.postMessage({type:'idp-template-preview-data',template:structuredClone(draft),mode:previewMode}, event.origin === 'null' ? '*' : event.origin); });
  window.IDP_TEMPLATES = {
    open() { screen='list'; query=''; appliedQuery=''; listPage=1; }, closeOrg() { if(rolePicker){rolePicker=null;return true;} if (templateDialog) {templateDialog=null;return true;} if (!orgOpen) return false; orgOpen=false; return true; }, list, isEditing() { return screen === 'edit'; }, render() { return screen==='list'?list():editor(); },
    handle(action,payload) {
      const name=action.slice(9);
      const index=Number(payload);
      if (name === 'action-fields-toggle') {
        actionFieldsOpen = !actionFieldsOpen;
        return true;
      }
      if (name === 'section-name-edit' || name === 'section-name-finish') {
        const item = draft.sections[index];
        if (name === 'section-name-edit') editingSectionNames.add(item);
        else editingSectionNames.delete(item);
        return true;
      }
       if(name.startsWith('role-picker-')) { if(name==='role-picker-open'){rolePicker={index,selected:[...assignedPeople(draft.roles[index])],available:[],chosen:[],category:'部门',group:'',query:'',appliedQuery:''};} else if(name==='role-picker-cancel') rolePicker=null; else if(name==='role-picker-confirm'){draft.roles[rolePicker.index].assignedPerson=[...rolePicker.selected];rolePicker=null;} else if(name==='role-picker-category'){rolePicker.category=payload;rolePicker.group='';rolePicker.available=[];} else if(name==='role-picker-group'){rolePicker.group=payload;rolePicker.available=[];} else if(name==='role-picker-search'){rolePicker.appliedQuery=rolePicker.query.trim();rolePicker.available=[];} else if(name==='role-picker-add'){rolePicker.available.forEach(person=>{if(!rolePicker.selected.includes(person))rolePicker.selected.push(person);});rolePicker.available=[];} else if(name==='role-picker-remove'){rolePicker.selected=rolePicker.selected.filter(person=>!rolePicker.chosen.includes(person));rolePicker.chosen=[];} else if(name==='role-picker-clear'){rolePicker.selected=[];rolePicker.chosen=[];} return true; } if(name==='role-person-remove'){const [i,j]=payload.split(':').map(Number);const people=[...assignedPeople(draft.roles[i])];people.splice(j,1);draft.roles[i].assignedPerson=people;return true;} if(name==='dialog-cancel'){templateDialog=null;return true;} if(name==='dialog-confirm'){const dialog=templateDialog;templateDialog=null;if(dialog?.action==='delete'){data=data.filter(x=>x.id!==dialog.id);save();}else if(dialog?.action==='disable'){const item=data.find(x=>x.id===dialog.id);if(item)item.status='已停用';save();}return true;} if(name.startsWith('scope-')) { if(name==='scope-reset'){scopeName='';scopeType='';scopeChecked=[];} else if(name==='scope-remove'){draft.organizations=draft.organizations.filter((_,i)=>!scopeChecked.includes(i));scopeChecked=[];} return true; } if(name.startsWith('org-')) { if(name==='org-open'){orgSelected=structuredClone(draft.organizations || []);orgPending=[];orgType='部门';orgSearch='';orgOpen=true;} else if(name==='org-cancel') orgOpen=false; else if(name==='org-confirm'){draft.organizations=structuredClone(orgSelected);orgOpen=false;} else if(name==='org-type'){orgType=orgType===payload?'':payload;orgSearch='';} else if(name==='org-add'){orgPending.filter(x=>!x.startsWith('selected:')).forEach(value=>{const [type, ...rest]=value.split(':');const name=rest.join(':');if(!orgSelected.some(x=>x.type===type && x.name===name)) orgSelected.push({type,name});});orgPending=[];} else if(name==='org-unselect'){orgSelected=orgSelected.filter((_,i)=>!orgPending.includes(`selected:${i}`));orgPending=[];} else if(name==='org-clear'){orgSelected=[];orgPending=[];} else if(name==='org-remove') draft.organizations.splice(index,1); return true; } if(name==='new'){draft=initial();expandedPlanSection=null;collapsedNodes=new WeakSet();expandedActionFields=new WeakSet();actionFieldsOpen=false;actionMoreOpen=false;customSettingsOpen=false;actionTypeOpen=false;activitiesOpen=false;reviewKind='stageReview';reviewExpanded={stageReview:false,planReview:false};section='basic';screen='edit';} else if(name==='edit'){draft=structuredClone(data.find(x=>x.id===payload));draft.sections.forEach(item=>{if(sectionKind(item)==='competency') item.name=item.name.replaceAll('胜任力','能力');});draft.stageReview ||= defaultStageReview();draft.planReview ||= defaultStageReview();draft.steps.review ??= (draft.steps.stageReview !== false || draft.steps.planReview !== false);draft.action.nodes ||= [];draft.action.nodes.forEach(node=>{node.methods ||= [];});if(!draft.action.form){const old=draft.action.nodes.filter(node=>(node.methods||[]).includes('自定义') && node.custom).map(node=>node.custom);draft.action.form=structuredClone(old[0] || {fields:[],hint:''});draft.action.form.fields ||= [];if(old.some(item=>JSON.stringify(item)!==JSON.stringify(old[0]))) draft.action.legacyFormsDiffer=true;}draft.action.form.actionFields ||= [{name:draft.action.form.typeName ?? '行动类型',type:'下拉选择',visible:draft.action.form.typeVisible !== false,required:!!draft.action.form.typeRequired,hint:draft.action.form.typeHint || '',options:draft.action.form.typeOptions || [...defaultActionTypes]}];draft.action.form.actionFields.forEach((field,i)=>{ field.key ||= i===0 ? 'actionType' : uid(); });draft.action.form.activities ||= [...defaultActivities];if(draft.action.form.activitySchema!==3){const hadCustom=draft.action.form.activities.includes('自定义');draft.action.form.activities=draft.action.form.activities.filter(item=>item!=='自定义');if(hadCustom && !draft.action.form.activities.includes('自学'))draft.action.form.activities.unshift('自学');draft.action.form.activitySchema=3;}expandedPlanSection=null;collapsedNodes=new WeakSet();expandedActionFields=new WeakSet();actionFieldsOpen=false;actionMoreOpen=false;customSettingsOpen=false;actionTypeOpen=false;activitiesOpen=false;reviewKind='stageReview';reviewExpanded={stageReview:false,planReview:false};section='basic';screen='edit';} else if(name==='preview' || name==='review-preview'){ if(name==='review-preview') reviewKind=payload; previewMode=section==='review'?(reviewKind==='planReview'?'planReview':'review'):'wizard'; try { sessionStorage.setItem('idp-template-preview',JSON.stringify(draft)); sessionStorage.setItem('idp-template-preview-mode',previewMode); } catch {} previewWindow=window.open('./template-preview.html?v=19','_blank'); if(!previewWindow) {showNotice('请允许浏览器打开新页签'); return true;} return false; } else if(name==='review-toggle'){reviewKind=payload;reviewExpanded[payload]=!reviewExpanded[payload];} else if(name==='section-toggle'){const item=draft.sections[index]; expandedPlanSection=expandedPlanSection===item ? null : item;} else if(name==='list'){screen='list';} else if(name==='section'){section=payload;} else if(name==='save'){commit(false);} else if(name==='publish'){commit(true);} else if(name==='search'){appliedQuery=query.trim();listPage=1;} else if(name==='reset'){query='';appliedQuery='';listPage=1;} else if(name==='page'){listPage=Math.max(1,index);} else if(name==='copy'){const item=structuredClone(data.find(x=>x.id===payload));item.id=uid();item.name += '（副本）';item.status='草稿';data.unshift(item);save();} else if(name==='delete'){templateDialog={message:'确定删除此草稿模板吗？',action:'delete',id:payload};} else if(name==='disable'){templateDialog={message:'确定停用该模板吗？',action:'disable',id:payload};} else if(name==='node-add'){draft.action.nodes.forEach(node=>collapsedNodes.add(node));draft.action.nodes.push({name:'',methods:[],custom:{instructionsRequired:false,timeRequired:!!draft.action.taskTime,standardRequired:!!draft.action.standard,attachmentRequired:!!draft.action.attachment,hint:''}});} else if(name==='node-toggle'){const node=draft.action.nodes[index];if(collapsedNodes.has(node)) collapsedNodes.delete(node);else collapsedNodes.add(node); } else if(name==='action-field-add'){draft.action.form.actionFields.push({key:uid(),name:'',type:'文本框',visible:true,required:false,hint:'',options:[]});} else if(name==='action-field-remove'){draft.action.form.actionFields.splice(index,1);} else if(name==='type-option-add'){(draft.action.form.actionFields[index].options ||= []).push('');} else if(name==='type-option-remove'){const [i,j]=payload.split(':').map(Number);draft.action.form.actionFields[i].options.splice(j,1);} else if(name==='action-type-toggle'){actionTypeOpen=!actionTypeOpen;} else if(name==='competency-link-toggle'){competencyLinkOpen=!competencyLinkOpen;} else if(name==='activities-toggle'){activitiesOpen=!activitiesOpen;} else if(name==='custom-settings'){customSettingsOpen=!customSettingsOpen;} else if(name==='action-more'){actionMoreOpen=!actionMoreOpen;} else if(name==='task-field-add'){const field={name:'',type:'单行文本',required:false,prompt:''};draft.action.form.fields.push(field);expandedActionFields.add(field);} else if(name==='task-field-toggle'){const field=draft.action.form.fields[index];if(expandedActionFields.has(field))expandedActionFields.delete(field);else expandedActionFields.add(field);} else if(name==='task-field-remove'){draft.action.form.fields.splice(index,1);} else if(name==='task-field-up' || name==='task-field-down'){const fields=draft.action.form.fields, other=index+(name==='task-field-up'?-1:1);if(other>=0 && other<fields.length) [fields[index],fields[other]]=[fields[other],fields[index]];} else if(name==='node-remove'){draft.action.nodes.splice(index,1);} else if(name==='node-up' && index>0){[draft.action.nodes[index-1],draft.action.nodes[index]]=[draft.action.nodes[index],draft.action.nodes[index-1]];} else if(name==='node-down' && index<draft.action.nodes.length-1){[draft.action.nodes[index+1],draft.action.nodes[index]]=[draft.action.nodes[index],draft.action.nodes[index+1]];} else if(name==='review-field-add'){draft[payload].fields.push({name:'',type:'文本域',required:false,visible:true,prompt:'',maxLength:1000});} else if(name==='review-field-remove'){const [key,i]=payload.split(':');draft[key].fields.splice(Number(i),1);} else if(name==='review-field-up' || name==='review-field-down'){const [key,i]=payload.split(':'), fields=draft[key].fields, current=Number(i), other=current+(name==='review-field-up'?-1:1);if(other>=0 && other<fields.length) [fields[current],fields[other]]=[fields[other],fields[current]];} else if(name==='role-add'){draft.roles.push({name:'',source:'管理员指定',required:false,permissions:[...defaultPermissions]});} else if(name==='role-remove'){if(index>0) draft.roles.splice(index,1);} else if(name==='section-add'){const item={kind:'custom',name:'',hint:'',enabled:true,fields:[{name:'',type:'文本域',required:false,prompt:''}]};draft.sections.push(item);expandedPlanSection=item;} else if(name==='section-remove'){const item=draft.sections[index];if(sectionKind(item)==='custom'){draft.sections.splice(index,1);if(expandedPlanSection===item) expandedPlanSection=null;}} else if(name==='section-up' && index>0){[draft.sections[index-1],draft.sections[index]]=[draft.sections[index],draft.sections[index-1]];} else if(name==='section-down' && index<draft.sections.length-1){[draft.sections[index+1],draft.sections[index]]=[draft.sections[index],draft.sections[index+1]];} else if(name==='field-add'){if(['custom','competency'].includes(sectionKind(draft.sections[index]))) (draft.sections[index].fields ||= []).push({name:'',type:'文本域',required:false,prompt:''});} else if(name==='field-remove'){const [i,j]=payload.split(':').map(Number);if(['custom','competency'].includes(sectionKind(draft.sections[i]))) draft.sections[i].fields.splice(j,1);} return true; },
    reorderSection(from,to) { if (!draft || from===to || from<0 || to<0 || from>=draft.sections.length || to>=draft.sections.length) return false; const [item]=draft.sections.splice(from,1);draft.sections.splice(to,0,item);return true; },
    input(el) { if(el.hasAttribute('data-role-picker-query') && rolePicker) rolePicker.query=el.value; if(el.hasAttribute('data-scope-name')) scopeName=el.value; if(el.hasAttribute('data-org-search')) { orgSearch=el.value; el.closest('.tpl-org-source').querySelectorAll('.tpl-org-item').forEach(row=>row.hidden=!row.textContent.includes(orgSearch)); } if(el.hasAttribute('data-template-query')) query=el.value; if(el.dataset.template && draft) { set(el.dataset.template,el.value); const counter=el.closest('.tpl-commit-input')?.querySelector('.tpl-commit-count'); if(counter) counter.textContent=`${el.value.length}/50`; } },
    change(el) { if(el.dataset.rolePickerCheck !== undefined && rolePicker) {const checks=rolePicker[el.dataset.rolePickerCheck];if(el.checked && !checks.includes(el.value))checks.push(el.value);if(!el.checked)checks.splice(checks.indexOf(el.value),1);return false;} if(el.hasAttribute('data-template-page-size')) {listPageSize=Number(el.value);listPage=1;return true;} if(el.hasAttribute('data-template-page-jump')) {listPage=Math.max(1,Number(el.value)||1);return true;} if(el.hasAttribute('data-scope-type')) {scopeType=el.value;return false;} if(el.dataset.scopeCheck !== undefined) {const i=Number(el.dataset.scopeCheck);if(el.checked && !scopeChecked.includes(i))scopeChecked.push(i);if(!el.checked)scopeChecked=scopeChecked.filter(x=>x!==i);return false;} if(el.dataset.orgPending !== undefined || el.dataset.orgSelected !== undefined) { const value=el.dataset.orgPending ?? `selected:${el.dataset.orgSelected}`; if(el.checked && !orgPending.includes(value)) orgPending.push(value); if(!el.checked) orgPending=orgPending.filter(x=>x!==value); return false; } if(el.dataset.templateActivity && draft){const value=el.dataset.templateActivity, items=draft.action.form.activities;if(el.checked && !items.includes(value))items.push(value);else if(!el.checked && items.includes(value))items.splice(items.indexOf(value),1);return true;} if(el.dataset.templateMethod && draft){const [i,method]=el.dataset.templateMethod.split(':');const methods=draft.action.nodes[Number(i)].methods; if(el.checked&&!methods.includes(method))methods.push(method);else if(!el.checked&&methods.includes(method))methods.splice(methods.indexOf(method),1);return true;} if(el.dataset.templateRadio && draft){set(el.dataset.templateRadio,el.value==='true');return false;} if(el.dataset.templateCheck && draft){set(el.dataset.templateCheck,el.hasAttribute('data-template-invert') ? !el.checked : el.checked);return true;} if(el.dataset.template && draft){set(el.dataset.template,el.value);return /^action\.form\.actionFields\.\d+\.type$/.test(el.dataset.template) || el.dataset.template==='scope' || /^roles\.\d+\.source$/.test(el.dataset.template);} return false; }
  };
})();
