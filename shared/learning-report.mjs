const timestamp=value=>value?new Date(value).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'未记录';
const lines=items=>items.length?items.join('\n'):'暂无记录。';
export function learningReport(state,courseId='',now=new Date()){
  const courses=state.courses.filter(c=>!courseId||c.id===courseId);
  const attempts=state.attempts.filter(a=>!courseId||a.course===courseId);
  const submissions=state.submissions.filter(s=>!courseId||s.course===courseId);
  const courseName=id=>state.courses.find(c=>c.id===id)?.title||'课程已移除';
  const topics=[...new Set(attempts.map(a=>a.topic||'未分类'))];
  const correct=attempts.filter(a=>a.correct).length;
  return '\uFEFF'+[
    '慧策学伴 · 学情报告',
    '导出时间：'+timestamp(now)+'（北京时间）',
    '课程范围：'+(courseId?courseName(courseId):'全部可见课程'),
    '数据口径：实际提交的练习与作业；重复练习计入次数。示例课程中的作答同样是本人的交互记录。',
    '\n一、学习概况',
    `课程数：${courses.length}；练习次数：${attempts.length}；答对次数：${correct}`,
    '练习正确率：'+(attempts.length?Math.round(correct/attempts.length*100)+'%':'暂无数据'),
    `作业提交：${submissions.length}；已批改：${submissions.filter(s=>s.status==='reviewed').length}`,
    '\n二、知识点练习表现',
    lines(topics.map(topic=>{const items=attempts.filter(a=>(a.topic||'未分类')===topic),n=items.filter(a=>a.correct).length;return `${topic}：${n}/${items.length} 次正确（${Math.round(n/items.length*100)}%）`;})),
    '说明：少量作答仅反映本次表现，不能直接代表知识掌握水平。',
    '\n三、练习明细',
    lines(attempts.map((a,i)=>`${i+1}. ${courseName(a.course)} / ${a.topic||'未分类'} / ${a.correct?'正确':'待巩固'} / ${timestamp(a.created)}`)),
    '\n四、作业与教师反馈',
    lines(submissions.map((s,i)=>`${i+1}. ${state.tasks.find(t=>t.id===s.task)?.title||'学习任务'}\n课程：${courseName(s.course)}；学生：${s.name||'未记录'}\n状态：${s.status==='reviewed'?'已批改；成绩：'+s.score+'/100':'待批改'}\n教师反馈：${s.feedback||'暂无'}\n下一步：${s.nextStep||'暂无'}\n提交时间：${timestamp(s.created)}`)),
    '\n五、后续复习',
    attempts.some(a=>!a.correct)?'建议回到课程资料，复习以下出现错题的知识点：'+[...new Set(attempts.filter(a=>!a.correct).map(a=>a.topic||'未分类'))].join('、'):'目前没有已记录的错题；可结合课程计划继续学习。'
  ].join('\r\n');
}
export function sampleReport(report){
  return '\uFEFF'+[
    '慧策学伴 · 示例学情报告',
    report.notice,
    `统计日期：${report.asOf}；学生：${report.student}；课程：${report.course}`,
    '\n一、阶段成绩',lines(report.stageScores.map(x=>`${x.date}：${x.score}/100`)),
    '\n二、复习任务',`共 ${report.tasks.total} 项；已完成 ${report.tasks.completed}；进行中 ${report.tasks.active}；待开始 ${report.tasks.pending}`,
    '\n三、知识点表现',lines(report.mastery.map(x=>`${x.label}：${x.value}%`)),
    '\n四、学习活动',lines(report.activity.filter(x=>x.count).map(x=>`${x.date}：${x.count} 次活动，${x.minutes} 分钟`)),
    '\n五、辅导反馈',report.feedback||'暂无',
    '说明：以上为教学示例，实际交互产生的练习与作业记录请在“学情分析”中另行导出。'
  ].join('\r\n');
}
