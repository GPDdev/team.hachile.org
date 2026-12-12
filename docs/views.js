import { categories, campuses, chinaDay, teamStatus } from './options.js';
import { label, t, formatDate } from './i18n.js';
import { icon } from './icons.js';

const artByCategory = { '竞赛': 0, '科研': 6, '大创': 2, '创业': 4, '课程作业': 5, '其他': 8 };
export const statuses = { accepted: t('accepted'), declined: t('declined'), pending: t('pending') };

export function esc(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

const tx = (key, values) => esc(t(key, values));

export function options(values, selected) {
  return values.map(v => `<option value="${esc(v)}"${selected === v ? ' selected' : ''}>${esc(label(v))}</option>`).join('');
}

export function art(team) {
  const index = team.art ?? artByCategory[team.category];
  return `<span class="art art-${index}" aria-hidden="true" style="background-position:${index % 3 * 50}% ${Math.floor(index / 3) * 50}%"></span>`;
}

function chips(team) {
  return `<div class="chips">${team.skills.split(' ').map(s => `<span>${esc(s)}</span>`).join('')}</div>`;
}

function category(team) {
  return `<span class="category cat-${categories.indexOf(team.category)}">${esc(label(team.category))}</span>`;
}

export function card(team, saved) {
  const template = team.art !== undefined;
  const status = teamStatus(team);
  const meta = template ? '' : `<span class="location">${esc(label(team.campus))}</span>`;
  const count = template ? tx('suggested', { n: team.capacity }) : tx('size', { filled: team.filled, total: team.capacity });
  let action = template ? t('use') : t('detail');
  if (team.applied) action = statuses[team.applied];
  if (team.pending !== undefined) action = team.pending ? t('waiting', { n: team.pending }) : t('manage');
  const date = template ? '' : `<span>${status === '招募中' ? tx('due', { date: formatDate(team.deadline, 'short') }) : esc(label(status))}</span>`;
  return `<article class="panel project-card">
    <div class="card-head">${art(team)}<div><div class="kinds">${category(team)}${meta}</div>
      <h3><button data-action="${template ? 'idea' : 'detail'}" data-id="${team.id}">${esc(team.title)}</button></h3>
    </div></div>
    <button class="bookmark" data-action="save" data-id="${team.id}" aria-pressed="${saved}" aria-label="${tx(saved ? 'unstar' : 'star')} ${esc(team.title)}">${icon('heart')}</button>
    <p>${esc(team.goal)}</p>
    ${chips(team)}
    <div class="card-foot"><span>${icon('people')}${count}</span>${date}<strong>${esc(action)} ${icon('arrow')}</strong></div>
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
      <label class="full">${tx('title')}<input name="title" required minlength="2" maxlength="48" placeholder="${tx('titleHint')}" value="${esc(team.title || '')}"></label>
      <label>${tx('type')}<select name="category">${options(categories, team.category)}</select></label>
      <label>${tx('where')}<select name="campus">${options(campuses, team.campus)}</select></label>
      <label>${tx('members')}<input type="number" name="members" required min="1" max="29" value="${initial}"></label>
      <label>${tx('capacity')}<input type="number" name="capacity" required min="2" max="30" value="${team.capacity || 3}"></label>
      ${accepted ? `<small class="full help">${tx('additional', { n: accepted })}</small>` : ''}
      <label class="full">${tx('skills')}<span class="hint">${tx('skillsHint')}</span><input required name="skills" maxlength="80" placeholder="${tx('skillsExample')}" value="${esc(team.skills || '')}"></label>
      <label class="full">${tx('goal')}<input name="goal" required minlength="2" maxlength="80" placeholder="${tx('goalHint')}" value="${esc(team.goal || '')}"></label>
      <label class="full">${tx('description')}<textarea name="description" required minlength="5" maxlength="800" rows="4" placeholder="${tx('descriptionHint')}">${esc(team.description || '')}</textarea></label>
      <label>${tx('deadline')}<input name="deadline" type="date" required min="${firstDay}" max="${lastDay}" value="${deadline}"></label>
      <label>${tx('leader')}<input required name="leader" maxlength="20" autocomplete="nickname" placeholder="${tx('visible')}" value="${esc(team.leader || '')}"></label>
      <label class="full">${tx('contact')}<input required minlength="3" maxlength="80" name="contact" placeholder="${tx('contactHint')}" value="${esc(team.contact || '')}"></label>
      <p class="full help">${tx('publicHint')}</p>
    </div>
    ${submitRow(editing ? t('save') : t('confirmPublish'))}
  </form>`;
}

function submitRow(label) {
  return `<div class="dialog-foot"><p class="error" role="alert"></p><button class="secondary" type="button" data-action="close">${tx('cancel')}</button><button class="primary" type="submit">${esc(label)}</button></div>`;
}

export function joinForm(team) {
  return `<form id="join-form" class="dialog-form">
    <div class="dialog-body fields">
      <h3 class="full">${esc(team.title)}</h3>
      <label class="full">${tx('name')}<input required name="name" maxlength="20" autocomplete="nickname" placeholder="${tx('nameHint')}"></label>
      <label class="full">${tx('message')}<textarea required name="message" minlength="5" maxlength="500" rows="5" placeholder="${tx('messageHint')}"></textarea></label>
      <label class="full">${tx('contact')}<input required name="contact" minlength="3" maxlength="80" placeholder="${tx('contactExample')}"></label>
      <p class="full help">${tx('privateHint')}</p>
    </div>
    ${submitRow(t('submit'))}
  </form>`;
}

function contactBox(label, contact) {
  return `<div class="contact-box">${esc(label)}<strong>${esc(contact)}</strong><button data-copy="${esc(contact)}" aria-label="${tx('copyContact')}">${icon('copy')}</button></div>`;
}

function applicationEntry(row, canApprove) {
  const controls = row.state === 'pending' ? `<div class="actions">
    <button class="secondary" data-action="decline" data-id="${row.id}">${tx('decline')}</button>
    <button class="primary" data-action="accept" data-id="${row.id}" ${canApprove ? '' : 'disabled'}>${tx('accept')}</button></div>` : '';
  return `<div class="applicant"><div class="spread"><strong>${esc(row.name)}</strong><small>${esc(statuses[row.state])}</small></div>
    <p>${esc(row.message)}</p>${row.contact ? contactBox(t('contact'), row.contact) : ''}${controls}</div>`;
}

function captainTools(team, open) {
  const applicants = team.applications.map(row => applicationEntry(row, open)).join('');
  return `<section class="review">
      <h3>${tx('applications', { n: team.applications.length })}</h3>${applicants || `<p class="help">${tx('noApplications')}</p>`}
    </section>
    <div class="manage">
      <button data-action="edit">${tx('edit')}</button>
      <button data-action="toggle">${team.closed ? t('reopen') : t('end')}</button>
      <button class="danger" data-action="delete">${tx('delete')}</button>
    </div>`;
}

function applicationInfo(row) {
  return `<section class="review">
    <div class="spread"><h3>${tx('application')}</h3><strong>${esc(statuses[row.state])}</strong></div>
    <p>${esc(row.message)}</p>
    ${row.contact ? contactBox(t('leaderContact'), row.contact) : ''}
    <button class="text-button" data-action="withdraw" data-id="${row.id}">${row.state === 'accepted' ? t('leave') : t('withdraw')}</button>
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
    <div class="card-head">${art(team)}<div><div class="kinds">${category(team)}<span>${esc(label(status))}</span></div><h3>${esc(team.title)}</h3></div></div>
    <div class="facts"><span>${icon('people')}${tx('size', { filled: team.filled, total: team.capacity })}</span><span>${icon('pin')}${esc(label(team.campus))}</span><span>${icon('time')}${tx('due', { date: formatDate(team.deadline) })}</span></div>
    <div class="byline">${tx('captain', { name: team.leader })}<span>${tx('posted', { date: formatDate(chinaDay(team.created_at)) })}</span></div>
    <h4>${tx('goal')}</h4><p>${esc(team.goal)}</p>
    <h4>${tx('skills')}</h4>${chips(team)}
    <h4>${tx('description')}</h4><p>${esc(team.description)}</p>
    ${extra}
  </div>
  <div class="dialog-foot">
    <button class="secondary" data-action="share">${icon('share')}${tx('share')}</button>
    <button class="secondary fav" data-action="save" data-id="${team.id}" aria-pressed="${saved}" aria-label="${tx('saveTeam')}">${icon('heart')}</button>
    ${apply ? `<button class="primary" data-action="join">${tx('join')}</button>` : ''}
  </div>`;
}
