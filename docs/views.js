import { categories, campuses, chinaDay, teamStatus } from './options.js';
import { icon } from './icons.js';

const artByCategory = { '竞赛': 0, '科研': 6, '大创': 2, '创业': 4, '课程作业': 5, '其他': 8 };
export const statuses = { accepted: '已通过', declined: '未通过', pending: '待处理' };

export function esc(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

export function options(values, selected) {
  return values.map(v => `<option${selected === v ? ' selected' : ''}>${esc(v)}</option>`).join('');
}

export function art(team) {
  const index = team.art ?? artByCategory[team.category];
  return `<span class="art art-${index}" aria-hidden="true" style="background-position:${index % 3 * 50}% ${Math.floor(index / 3) * 50}%"></span>`;
}

function chips(team) {
  return `<div class="chips">${team.skills.split(' ').map(s => `<span>${esc(s)}</span>`).join('')}</div>`;
}

function category(team) {
  return `<span class="category cat-${categories.indexOf(team.category)}">${esc(team.category)}</span>`;
}

export function card(team, saved) {
  const template = team.art !== undefined;
  const status = teamStatus(team);
  const meta = template ? '' : `<span class="location">${esc(team.campus)}</span>`;
  const count = template ? `建议 ${team.capacity} 人` : `${team.filled}/${team.capacity} 人`;
  let action = template ? '使用模板' : '查看详情';
  if (team.applied) action = statuses[team.applied];
  if (team.pending !== undefined) action = team.pending ? `${team.pending} 条待处理` : '管理队伍';
  const date = template ? '' : `<span>${status === '招募中' ? esc(team.deadline.slice(5).replace('-', '/')) + ' 截止' : status}</span>`;
  return `<article class="panel project-card">
    <div class="card-head">${art(team)}<div><div class="kinds">${category(team)}${meta}</div>
      <h3><button data-action="${template ? 'idea' : 'detail'}" data-id="${team.id}">${esc(team.title)}</button></h3>
    </div></div>
    <button class="bookmark" data-action="save" data-id="${team.id}" aria-pressed="${saved}" aria-label="${saved ? '取消收藏' : '收藏'}${esc(team.title)}">${icon('heart')}</button>
    <p>${esc(team.goal)}</p>
    ${chips(team)}
    <div class="card-foot"><span>${icon('people')}${count}</span>${date}<strong>${action} ${icon('arrow')}</strong></div>
  </article>`;
}

export function compose(team = {}, editing = false) {
  const initial = editing ? team.members : 1;
  const accepted = editing ? team.filled - initial : 0;
  const firstDay = chinaDay();
  const lastDay = chinaDay(Date.now() + 365 * 86400000);
  const deadline = team.deadline >= firstDay ? team.deadline : chinaDay(Date.now() + 14 * 86400000);
  return `<form id="publish-form" class="dialog-form">
    <div class="dialog-body fields">
      <label class="full">项目名称<input name="title" required minlength="2" maxlength="48" placeholder="例如，数学建模竞赛招募编程队友" value="${esc(team.title || '')}"></label>
      <label>项目类型<select name="category">${options(categories, team.category)}</select></label>
      <label>活动校区<select name="campus">${options(campuses, team.campus)}</select></label>
      <label>已有人数<input type="number" name="members" required min="1" max="29" value="${initial}"></label>
      <label>队伍总人数<input type="number" name="capacity" required min="2" max="30" value="${team.capacity || 3}"></label>
      ${accepted ? `<small class="full help">已通过的 ${accepted} 位队友会另外计入已有人数。</small>` : ''}
      <label class="full">所需技能<span class="hint">用空格或逗号分隔，最多 5 项</span><input required name="skills" maxlength="80" placeholder="例如，Python、建模、论文写作" value="${esc(team.skills || '')}"></label>
      <label class="full">组队目标<input name="goal" required minlength="2" maxlength="80" placeholder="用一句话介绍你想一起完成的事" value="${esc(team.goal || '')}"></label>
      <label class="full">招募说明<textarea name="description" required minlength="5" maxlength="800" rows="4" placeholder="介绍已有成员、缺少的角色、时间安排和期望。请勿放入私人联系方式。">${esc(team.description || '')}</textarea></label>
      <label>截止日期<input name="deadline" type="date" required min="${firstDay}" max="${lastDay}" value="${deadline}"></label>
      <label>队长昵称<input required name="leader" maxlength="20" autocomplete="nickname" placeholder="公开显示" value="${esc(team.leader || '')}"></label>
      <label class="full">联系方式<input required minlength="3" maxlength="80" name="contact" placeholder="QQ、微信或邮箱，仅通过申请的队友可见" value="${esc(team.contact || '')}"></label>
      <p class="full help">除联系方式外，以上内容将公开。可在「我的组队」管理招募，请保存好本浏览器的管理码。</p>
    </div>
    ${submitRow(editing ? '保存修改' : '确认发布')}
  </form>`;
}

function submitRow(label) {
  return `<div class="dialog-foot"><p class="error" role="alert"></p><button class="secondary" type="button" data-action="close">取消</button><button class="primary" type="submit">${label}</button></div>`;
}

export function joinForm(team) {
  return `<form id="join-form" class="dialog-form">
    <div class="dialog-body fields">
      <h3 class="full">${esc(team.title)}</h3>
      <label class="full">你的昵称<input required name="name" maxlength="20" autocomplete="nickname" placeholder="队长如何称呼你？"></label>
      <label class="full">申请说明<textarea required name="message" minlength="5" maxlength="500" rows="5" placeholder="介绍一下你能负责的部分、相关经验和可投入的时间"></textarea></label>
      <label class="full">联系方式<input required name="contact" minlength="3" maxlength="80" placeholder="QQ、微信或邮箱"></label>
      <p class="full help">申请说明只发给队长。通过后双方可查看对方的联系方式，请回到「我的组队」查看进度。</p>
    </div>
    ${submitRow('提交申请')}
  </form>`;
}

function contactBox(label, contact) {
  return `<div class="contact-box">${label}<strong>${esc(contact)}</strong><button data-copy="${esc(contact)}" aria-label="复制联系方式">${icon('copy')}</button></div>`;
}

function applicationEntry(row, canApprove) {
  const controls = row.state === 'pending' ? `<div class="actions">
    <button class="secondary" data-action="decline" data-id="${row.id}">婉拒</button>
    <button class="primary" data-action="accept" data-id="${row.id}" ${canApprove ? '' : 'disabled'}>通过申请</button></div>` : '';
  return `<div class="applicant"><div class="spread"><strong>${esc(row.name)}</strong><small>${statuses[row.state]}</small></div>
    <p>${esc(row.message)}</p>${row.contact ? contactBox('联系方式', row.contact) : ''}${controls}</div>`;
}

function captainTools(team, open) {
  const applicants = team.applications.map(row => applicationEntry(row, open)).join('');
  return `<section class="review">
      <h3>入队申请（${team.applications.length}）</h3>${applicants || '<p class="help">还没有收到申请，可以分享招募链接给同学。</p>'}
    </section>
    <div class="manage">
      <button data-action="edit">编辑招募</button>
      <button data-action="toggle">${team.closed ? '重新招募' : '结束招募'}</button>
      <button class="danger" data-action="delete">删除招募</button>
    </div>`;
}

function applicationInfo(row) {
  return `<section class="review">
    <div class="spread"><h3>我的申请</h3><strong>${statuses[row.state]}</strong></div>
    <p>${esc(row.message)}</p>
    ${row.contact ? contactBox('队长联系方式', row.contact) : ''}
    <button class="text-button" data-action="withdraw" data-id="${row.id}">${row.state === 'accepted' ? '退出队伍' : '撤回申请'}</button>
  </section>`;
}

export function detail(team, saved) {
  const status = teamStatus(team);
  const open = status === '招募中';
  const apply = !team.mine && !team.application && open;
  let extra = '';
  if (team.mine) extra = captainTools(team, open);
  if (team.application) extra = applicationInfo(team.application);
  return `<div class="dialog-body">
    <div class="card-head">${art(team)}<div><div class="kinds">${category(team)}<span>${status}</span></div><h3>${esc(team.title)}</h3></div></div>
    <div class="facts"><span>${icon('people')}${team.filled}/${team.capacity} 人</span><span>${icon('pin')}${esc(team.campus)}</span><span>${icon('time')}${esc(team.deadline)} 截止</span></div>
    <div class="byline">队长 ${esc(team.leader)}<span>${chinaDay(team.created_at)} 发布</span></div>
    <h4>组队目标</h4><p>${esc(team.goal)}</p>
    <h4>需要的技能</h4>${chips(team)}
    <h4>招募说明</h4><p>${esc(team.description)}</p>
    ${extra}
  </div>
  <div class="dialog-foot">
    <button class="secondary" data-action="share">${icon('share')}复制链接</button>
    <button class="secondary fav" data-action="save" data-id="${team.id}" aria-pressed="${saved}" aria-label="收藏队伍">${icon('heart')}</button>
    ${apply ? '<button class="primary" data-action="join">申请加入</button>' : ''}
  </div>`;
}
