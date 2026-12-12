export const categories = ['竞赛', '科研', '大创', '创业', '课程作业', '其他'];
export const campuses = ['不限校区', '四平路校区', '嘉定校区', '彰武路校区', '沪西校区', '沪北校区', '线上协作'];

export function chinaDay(time = Date.now()) {
  return new Date(time + 8 * 3600000).toISOString().slice(0, 10);
}

export function teamStatus(team, today = chinaDay()) {
  if (team.closed) return '已结束';
  if (team.deadline < today) return '已截止';
  if (team.filled >= team.capacity) return '已满员';
  return '招募中';
}
