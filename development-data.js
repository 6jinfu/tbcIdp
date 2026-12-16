// Reporting periods are closed calendar periods. All example IDs and events are synthetic.
window.IDP_ANALYSIS = (() => {
  'use strict';
  const templates = ['后备干部培养','专业人才发展','自主学习'];
  const orgs = ['营销中心','研发中心','运营中心','产品中心','供应链中心','职能中心'];
  const skills = ['团队管理','沟通协作','战略思维','目标管理','客户洞察','创新能力'];
  const types = ['在岗实践','对外交流','培训学习'];
  const unique = list => [...new Set(list)];
  const people = list => unique(list.map(r=>r.person).filter(id=>id && id!=='--')).length;
  const rate = (n,d) => d ? (100*n/d).toFixed(1)+'%' : '—';
  const inRange = (day,start,end) => day>=start && day<=end;
  const periods = {
    '2026 年第三季度':['2026-07-01','2026-09-30'],
    '2026 年第二季度':['2026-04-01','2026-06-30'],
    '2026 年第一季度':['2026-01-01','2026-03-31'],
    '2026 年前三季度':['2026-01-01','2026-09-30']
  };
  const methodNames=['任务全部完成','部分完成','均未完成'];
  const pad = n=>String(n).padStart(2,'0');
  function makeExamples() {
    let seed=4083;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    const pick=list=>list[Math.floor(rand()*list.length)];
    const plans=[];
    const monthDate=(m,d)=>'2026-'+pad(m)+'-'+pad(d);
    for(let i=0;i<224;i++){
      const orgIndex=Math.floor(rand()**1.26*orgs.length);
      const person='E'+(10001+i);
      const kind=pick([0,0,0,1,1,2]);
      for(const k of (i%9===0 && kind!==2?[kind,2]:[kind])){
        const id='P'+(3101+plans.length);
        const plan={id,person,dept:orgs[orgIndex],template:templates[k],start:'2026-01-01',end:'2026-12-31',
          coach:k!==2,goals:[],stages:[]};
        if(k!==2){
          const select=()=>skills[Math.floor(rand()**1.35*skills.length)];
          plan.goals=unique([select(),select()]);
        }
        for(let q=1;q<=3;q++){
          const due=monthDate(q*3,20);
          const stageId=id+'-'+q;
          const stage={stageId,due,tasks:[],review:'',reply:'',hasReview:k!==2};
          const p=rand()+[.12,-.07,.06,-.06,.02,-.09][orgIndex]-.035*(q-2);
          const total=rand()<.038?0:2+Math.floor(rand()*4);
          const goal=pick(plan.goals);
          const linked=goal&&rand()>(goal==='战略思维'?.53:.14);
          for(let t=1;t<=total;t++){
            const completed=p<.7 || (p<.9 && t<total);
            const shift=completed?rand():0;
            const day=completed?Math.floor(rand()*27)+1:0;
            const done=completed ? monthDate(q*3-(shift<.17?2:shift<.54?1:0),day) : '';
            const taskDue=t===1 && rand()<.21 ? monthDate(q*3-1,25) : due;
            stage.tasks.push({taskId:stageId+'-'+t,skill:linked?goal:'',type:pick([0,0,0,1,2]),done,due:taskDue});
          }
          if(stage.hasReview && total && rand()<.84){
            stage.review=monthDate(q*3,22);
            if(rand()>.22) stage.reply=monthDate(q*3,25);
          }
          plan.stages.push(stage);
        }
        plans.push(plan);
      }
    }
    return plans;
  }
  const examples=makeExamples();
  const project = () => window.IDP_DATA.plans.map(r=>{
    const [start,end]=String(r.period).split(' ~ ');
    const created=String(r.createdAt).replace(/^(\d\d)-(\d\d)-(\d{4})$/,'$3-$1-$2');
    return {name:r.name,person:r.employeeId?.trim(),learner:r.learner,dept:r.department||'未标明',start,end,created,status:r.status};
  });
  const parents = ({id,person,dept,template})=>({id,person,dept,template});
  function analyze(f) {
    const demo=f.source==='演示数据';
    const [start,end]=periods[f.period]||['','9999-12-31'];
    const all=demo?examples:project();
    const matchesPeriod=r=>{
      if(f.period==='全部时间') return true;
      if(!demo && f.basis==='创建日期') return inRange(r.created,start,end);
      if(!demo && f.basis==='截止日期') return r.created<=end && inRange(r.end,start,end);
      return r.start<=end && r.end>=start && (demo || r.created<=end);
    };
    const rows=all.filter(r=>(!f.org.length||f.org.includes(r.dept)) &&
      (!demo || f.template==='全部模板'||f.template===r.template) &&
      matchesPeriod(r));
    const model={demo,rows,start,end,orgs:unique(all.map(r=>r.dept)),scope:[f.source,f.period,f.org.join('、')||'全部部门',demo?f.template:f.period==='全部时间'?'':f.basis].filter(Boolean).join(' · ')};
    if(!demo) return model;
    const stages=[],tasks=[];
    for(const plan of rows){
      for(const stage of plan.stages){
        const item={...parents(plan),...stage};
        const items=stage.tasks.map(t=>({...parents(plan),stageId:stage.stageId,...t,done:t.done<=end?t.done:''}));
        tasks.push(...items);
        if(!inRange(stage.due,start,end)) continue;
        const total=items.length, finished=items.filter(t=>t.done).length;
        const state=!total?3:finished===total?0:finished?1:2;
        stages.push({...item,total,finished,state});
      }
    }
    const due=tasks.filter(t=>inRange(t.due,start,end));
    const done=tasks.filter(t=>inRange(t.done,start,end));
    const eligible=stages.filter(s=>s.total);
    const groups=[0,1,2,3].map(i=>stages.filter(s=>s.state===i));
    const reviews=stages.filter(s=>s.hasReview && s.review);
    const pending=reviews.filter(s=>!s.reply);
    const directions=skills.map(skill=>{
      const selected=rows.filter(p=>p.goals.includes(skill));
      const linked=due.filter(t=>t.skill===skill);
      const acted=linked.filter(t=>t.done);
      const ids=new Set(linked.map(t=>t.person));
      return {skill,selected,linked,acted,gap:selected.filter(p=>!ids.has(p.person)),n:people(selected),l:people(linked),a:people(acted)};
    }).filter(g=>g.n).sort((a,b)=>b.n-a.n);
    return Object.assign(model,{stages,due,done,eligible,groups,reviews,pending,directions});
  }
  // One person per direction. Only count feedback on stages containing a related due task.
  function follow(direction,stages) {
    const selected=new Map();
    for(const plan of direction.selected){
      if(!selected.has(plan.person)) selected.set(plan.person,{person:plan.person,dept:plan.dept,plans:[],tasks:[]});
      selected.get(plan.person).plans.push(plan.id);
    }
    for(const task of direction.linked) selected.get(task.person)?.tasks.push(task);
    const byId=new Map(stages.map(s=>[s.stageId,s]));
    return [...selected.values()].map(row=>{
      const completed=row.tasks.filter(t=>t.done).length;
      const related=unique(row.tasks.map(t=>t.stageId)).map(id=>byId.get(id)).filter(s=>s?.hasReview);
      const submitted=related.filter(s=>s.review);
      const replied=submitted.filter(s=>s.reply);
      const bucket=!row.tasks.length?3:!completed?2:completed===row.tasks.length?0:1;
      return {...row,skill:direction.skill,completed,bucket,related,
        review:related.length?submitted.length+' / '+related.length:'—',
        feedback:submitted.length?replied.length+' / '+submitted.length:'—'};
    });
  }
  return {follow,analyze,templates,periods,people,rate,unique,methodNames,types};
})();
