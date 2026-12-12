import { categories, campuses, chinaDay, teamStatus } from './options.js';
import { apiError, formatDate, label, messages, t } from './i18n.js';
import { templates } from './ideas.js';
import { icon } from './icons.js';
import { mountUniGun } from './unigun.js';
import { esc, options, card, compose, detail, joinForm } from './views.js';

const ideas = templates.map(item => ({ ...item, ...messages.templates[item.id] }));
const tx = (key, values) => esc(t(key, values));
const $ = selector => document.querySelector(selector);
const dialog = $('#dialog');
const notice = $('#notice');
const languages = $('.languages');
const query = $('#query');
const filters = $('#filters');
const board = $('#results');
const homeApi = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ? '' : 'https://team-api.hachile.org';
const keyName = 'tongji-team-key-v1';
const savedName = 'tongji-team-stars-v1';
const categoryIcons = ['grid', 'trophy', 'flask', 'rocket', 'bag', 'book', 'more'];
let saved = new Set();
let view = 'explore';
let category = 'all';
let mineTab = 'created';
let teams = [];
let mine = { created: [], applied: [] };
let error = '';
let current;
let loading = true;
let inFlight = false;
let requestNumber = 0;
let noticeTimer;
let filter = { campus: '', include: 'all', order: 'newest' };

const teamId = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
const templateIds = new Set(templates.map(item => item.id));

function identity(create = false) {
  try {
    const key = localStorage.getItem(keyName);
    if (key && /^[0-9a-f]{64}$/.test(key)) return key;
    if (!create) return '';
    const fresh = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(keyName, fresh);
    return fresh;
  } catch {
    if (create) throw new Error(t('storage'));
    return '';
  }
}

async function api(path, method = 'GET', data, customKey) {
  const token = customKey ?? (path === '/teams' && method === 'GET' ? '' : identity(method !== 'GET'));
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (data) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(homeApi + '/api' + path, {
      method, headers, body: data && JSON.stringify(data), signal: AbortSignal.timeout(12000)
    });
  } catch {
    throw new Error(t('offline'));
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(apiError(result.error, response.status));
  return result;
}

function notify(message) {
  clearTimeout(noticeTimer);
  (dialog.open ? dialog : document.body).append(notice);
  notice.textContent = message;
  notice.hidden = false;
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 2800);
}

async function copy(text, message = t('copied')) {
  try {
    await navigator.clipboard.writeText(text);
    notify(message);
  } catch {
    window.prompt(t('copyManually'), text);
  }
}

async function changeStar(id) {
  if (await account.toggle(id)) notify(saved.has(id) ? t('starred') : t('unstarred'));
  else if (dialog.open || !$('#unigun').childElementCount) {
    notify($('#unigun .ug-status')?.textContent || t('storageStar'));
  }
}

function choiceBar() {
  const personal = view === 'mine';
  const choices = personal ? ['created', 'applied'] : ['all', ...categories];
  $('#choices').innerHTML = choices.map((value, index) =>
    `<button data-choice="${esc(value)}" aria-pressed="${value === (personal ? mineTab : category)}">${personal ? '' : icon(categoryIcons[index])}${personal || value === 'all' ? tx(value) : esc(label(value))}</button>`
  ).join('');
  $('.filter-area').hidden = personal;
}

function grid(items) {
  return `<div class="project-grid">${items.map(item => card(item, saved.has(item.id))).join('')}</div>`;
}

function emptyState(title, action, text) {
  return `<div class="panel empty"><h3>${esc(title)}</h3><button class="secondary" data-action="${action}">${esc(text)}</button></div>`;
}

function matches(item) {
  if (category !== 'all' && item.category !== category) return false;
  const content = [item.title, item.goal, item.description, item.skills, item.category, label(item.category),
    item.campus, label(item.campus), item.leader]
    .join(' ').toLowerCase();
  return query.value.trim().toLowerCase().split(/\s+/).every(term => content.includes(term));
}

function renderResults() {
  board.setAttribute('aria-busy', String(loading));
  const filterOn = filter.campus || filter.include !== 'all' || filter.order !== 'newest';
  $('#filter-btn').classList.toggle('applied', !!filterOn);
  const hints = [query.value.trim() && `“${query.value.trim()}”`, label(filter.campus),
    filter.include === 'recruiting' && t('onlyTeams'), filter.include === 'ideas' && t('onlyIdeas'),
    filter.order === 'closing' && t('closing')].filter(Boolean);
  $('#filter-state').innerHTML = hints.length ? `<span>${esc(hints.join(' / '))}</span><button data-action="clear">${tx('clear')} ${icon('close')}</button>` : '';
  const retry = error ? `<p class="retry">${esc(error)}<button data-action="retry">${tx('retry')}</button></p>` : '';
  if (view === 'mine') {
    const entries = mineTab === 'created' ? mine.created : mine.applied;
    const isOwner = mineTab === 'created';
    board.innerHTML = retry || (loading ? `<p class="loading">${tx('loadingMine')}</p>` :
      entries.length ? grid(entries) : emptyState(isOwner ? t('notCreated') : t('notApplied'),
        isOwner ? 'publish' : 'explore', isOwner ? t('publish') : t('find')));
    return;
  }
  const eligible = item => matches(item) && (view !== 'saved' || saved.has(item.id));
  const list = filter.include === 'ideas' ? [] : teams.filter(item => eligible(item) &&
    (!filter.campus || item.campus === filter.campus || item.campus === '不限校区'));
  if (filter.order === 'closing') list.sort((a, b) => a.deadline.localeCompare(b.deadline));
  const templates = filter.include === 'recruiting' || filter.campus ? [] : ideas.filter(eligible);
  let html = retry;
  if (list.length) {
    html += `<div class="list-title"><h2>${view === 'saved' ? t('savedTeams') : t('recruiting')}</h2><span>${tx('teamCount', { n: list.length })}</span></div>${grid(list)}`;
  }
  if (templates.length) {
    const hint = !list.length && !error && !loading && view === 'explore' && filter.include === 'all'
      ? (query.value.trim() || category !== 'all' ? t('noMatchIdea') : t('emptyHint')) : t('editable');
    html += `<div class="list-title"><h2>${tx('ideas')}</h2><span>${esc(hint)}</span></div>${grid(templates)}`;
  }
  if (!html) {
    if (loading) html = `<p class="loading">${tx('loading')}</p>`;
    else if (view === 'saved' && !saved.size) html = emptyState(t('emptySaved'), 'explore', t('browse'));
    else html = emptyState(t('noMatch'), 'clear', t('clear'));
  }
  board.innerHTML = html;
}

async function refresh() {
  const version = ++requestNumber;
  const page = view;
  loading = true;
  error = '';
  renderResults();
  try {
    if (page === 'mine') {
      const result = identity() ? await api('/me') : { created: [], applied: [] };
      if (version === requestNumber) mine = result;
    } else {
      const result = await api('/teams');
      if (page === 'saved') {
        const missing = [...saved].filter(id => teamId.test(id) && !result.teams.some(t => t.id === id));
        const extras = await Promise.allSettled(missing.map(id => api('/teams/' + id)));
        extras.forEach(r => { if (r.status === 'fulfilled') result.teams.push(r.value.team); });
      }
      if (version === requestNumber) teams = result.teams;
    }
  } catch (e) {
    if (version === requestNumber) error = e.message;
  } finally {
    if (version === requestNumber) {
      loading = false;
      renderResults();
    }
  }
}

function clearFilters() {
  category = 'all';
  query.value = '';
  filters.reset();
  filter = { campus: '', include: 'all', order: 'newest' };
  choiceBar();
  renderResults();
}

function navigate({ keepDialog = false } = {}) {
  view = ['mine', 'saved'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'explore';
  if (dialog.open && !keepDialog) dialog.close();
  $('#navigation').querySelectorAll('a').forEach(link => {
    if (link.hash === '#' + view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  $('.hero').hidden = view !== 'explore';
  $('#personal').hidden = view === 'explore';
  $('#key-button').hidden = view !== 'mine';
  $('#personal-title').textContent = view === 'mine' ? t('mine') : t('saved');
  $('#personal-info').textContent = view === 'mine' ? t('mineHint') : t(account.user ? 'syncedHint' : 'savedHint');
  mineTab = 'created';
  teams = [];
  hideFilters();
  clearFilters();
  if (!keepDialog) refresh();
  window.scrollTo(0, 0);
}

function showDialog(title, content) {
  notice.hidden = true;
  document.body.append(notice);
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2>
    <button class="dismiss" data-action="close" aria-label="${tx('close')}">${icon('close')}</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
  document.documentElement.classList.add('modal-open');
  dialog.scrollTop = 0;
  dialog.querySelector('.dismiss').focus({ preventScroll: true });
}

function beginEdit(seed, editing = false) {
  const id = editing ? seed.id : crypto.randomUUID();
  showDialog(editing ? t('edit') : seed ? t('fromIdea') : t('publish'), compose(seed, editing));
  const form = $('#publish-form');
  form.onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    data.members = Number(data.members);
    data.capacity = Number(data.capacity);
    data.id = id;
    const accepted = editing ? seed.filled - seed.members : 0;
    if (data.members >= data.capacity || data.members + accepted > data.capacity) {
      form.querySelector('.error').textContent = t('checkSize');
      return;
    }
    save(async () => {
      await api(editing ? '/teams/' + id : '/teams', editing ? 'PATCH' : 'POST', data);
      if (!editing) {
        if (view !== 'mine') {
          history.replaceState(null, '', location.pathname + '#explore');
          navigate({ keepDialog: true });
        } else mineTab = 'created';
        choiceBar();
      }
      await showTeam(id);
      notify(editing ? t('updated') : t('published'));
    });
  };
}

async function save(action) {
  if (inFlight) return;
  inFlight = true;
  const submit = dialog.querySelector('button[type="submit"]');
  if (submit) submit.disabled = true;
  dialog.setAttribute('aria-busy', 'true');
  try {
    await action();
    refresh();
  } catch (e) {
    const alert = dialog.querySelector('.error');
    if (alert) alert.textContent = e.message;
    else notify(e.message);
  } finally {
    inFlight = false;
    dialog.removeAttribute('aria-busy');
    if (submit) submit.disabled = false;
  }
}

async function showTeam(id) {
  showDialog(t('teamDetails'), `<div class="dialog-body loading">${tx('loadingTeam')}</div>`);
  const pending = dialog.querySelector('.loading');
  try {
    const { team } = await api('/teams/' + id);
    if (!dialog.open || !pending.isConnected) return;
    current = team;
    showDialog(team.mine ? t('manage') : t('teamDetails'), detail(team, saved.has(id)));
  } catch (e) {
    if (dialog.open && pending.isConnected) showDialog(t('teamDetails'), `<div class="dialog-body retry">${esc(e.message)}<button data-action="detail" data-id="${esc(id)}">${tx('retry')}</button></div>`);
  }
}

function join() {
  const id = current.id;
  showDialog(t('join'), joinForm(current));
  $('#join-form').onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    save(async () => {
      await api('/teams/' + id + '/applications', 'POST', data);
      await showTeam(id);
      notify(t('submitted'));
    });
  };
}

function showKey() {
  const key = identity(true);
  showDialog(t('key'), `<form id="key-form" class="dialog-form">
    <div class="dialog-body fields">
      <p class="full">${tx('keyIntro')}</p>
      <button class="secondary full" type="button" data-action="copy-key">${icon('copy')}${tx('copyKey')}</button>
      <label class="full">${tx('restore')}<input type="password" placeholder="${tx('pasteKey')}" name="key" required minlength="64" maxlength="64" autocomplete="off"></label>
      <p class="full help">${tx('keyWarning')}</p>
    </div><div class="dialog-foot"><p role="alert" class="error"></p><button type="submit" class="primary">${tx('importKey')}</button></div>
  </form>`);
  $('#key-form').onsubmit = async e => {
    e.preventDefault();
    const next = e.currentTarget.elements.key.value.trim().toLowerCase();
    await save(async () => {
      if (!/^[0-9a-f]{64}$/.test(next)) throw new Error(t('badKey'));
      const result = await api('/me', 'GET', null, next);
      if (!result.created.length && !result.applied.length) throw new Error(t('unknownKey'));
      if (key !== next && !confirm(t('switchKey'))) return;
      localStorage.setItem(keyName, next);
      mine = result;
      mineTab = result.created.length ? 'created' : 'applied';
      choiceBar();
      dialog.close();
      notify(t('restored'));
    });
  };
}

function help() {
  showDialog(t('help'), `<div class="dialog-body">
    <h3>${tx('helpFind')}</h3><p>${tx('helpFindText')}</p>
    <h4>${tx('helpPublic')}</h4><p>${tx('helpPublicText')}</p>
    <h4>${tx('helpManage')}</h4><p>${tx('helpManageText')}</p>
    <p>${tx('helpDeadline')}</p>
  </div>`);
}

function manage(action, id) {
  const teamPath = '/teams/' + current.id;
  const confirmations = {
    delete: t('confirmDelete'),
    withdraw: current.application?.state === 'accepted' ? t('confirmLeave') : t('confirmWithdraw'),
    decline: t('confirmDecline'),
    accept: t('confirmAccept'),
    toggle: current.closed ? t('confirmReopen') : t('confirmEnd')
  };
  if (action === 'toggle' && current.closed && current.deadline < chinaDay()) return notify(t('changeDate'));
  if (!confirm(confirmations[action])) return;
  save(async () => {
    if (action === 'delete') {
      await api(teamPath, 'DELETE');
      if (saved.has(current.id)) await changeStar(current.id);
      dialog.close();
      notify(t('deleted'));
      return;
    }
    if (action === 'toggle') await api(teamPath, 'PATCH', { closed: !current.closed });
    else if (action === 'withdraw') await api('/applications/' + id, 'DELETE');
    else await api('/applications/' + id, 'PATCH', { state: action === 'accept' ? 'accepted' : 'declined' });
    await showTeam(current.id);
    notify(t('success'));
  });
}

function hideFilters() {
  filters.hidden = true;
  $('#filter-btn').setAttribute('aria-expanded', 'false');
}

function search() {
  category = 'all';
  choiceBar();
  renderResults();
  if (matchMedia('(max-width: 740px)').matches) {
    query.blur();
    $('.toolbar').scrollIntoView({ block: 'start' });
  }
}

document.querySelectorAll('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon));
filters.elements.campus.innerHTML = `<option value="">${tx('allCampuses')}</option>` + options(campuses.filter(c => c !== '不限校区'));
$('#filter-btn').onclick = () => {
  if (!filters.hidden) return hideFilters();
  for (const [key, value] of Object.entries(filter)) filters.elements[key].value = value;
  filters.hidden = false;
  $('#filter-btn').setAttribute('aria-expanded', 'true');
};
filters.onsubmit = e => {
  e.preventDefault();
  filter = Object.fromEntries(new FormData(filters));
  hideFilters();
  renderResults();
};
$('#search').onsubmit = e => { e.preventDefault(); search(); };
query.oninput = renderResults;
new ResizeObserver(([entry]) => {
  const hint = entry.contentRect.width < 260 ? t('searchShort') : t('searchPlaceholder');
  if (query.placeholder !== hint) query.placeholder = hint;
}).observe(query);
$('.suggestions').onclick = e => {
  if (!e.target.matches('button')) return;
  query.value = e.target.textContent;
  search();
};
$('#choices').onclick = e => {
  const button = e.target.closest('button');
  if (!button) return;
  if (view === 'mine') mineTab = button.dataset.choice;
  else category = button.dataset.choice;
  $('#choices').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  renderResults();
};
// Keep the current section and shared team URL across language editions.
languages.addEventListener('toggle', () => {
  if (!languages.open) return;
  hideFilters();
  for (const link of languages.querySelectorAll('a')) {
    link.search = location.search;
    link.hash = location.hash;
  }
});
languages.addEventListener('focusout', e => {
  if (e.relatedTarget && !languages.contains(e.relatedTarget)) languages.open = false;
});
document.addEventListener('click', e => {
  if (!languages.contains(e.target)) languages.open = false;
  if (!e.target.closest('.filter-area')) hideFilters();
  const button = e.target.closest('button');
  if (!button || inFlight) return;
  const { action, id } = button.dataset;
  if (button.hasAttribute('data-copy')) return copy(button.dataset.copy);
  try {
    switch (action) {
      case 'publish': return beginEdit();
      case 'edit': return beginEdit(current, true);
      case 'idea': return beginEdit(ideas.find(idea => idea.id === id));
      case 'detail': return showTeam(id);
      case 'save': return changeStar(id);
      case 'close': return dialog.close();
      case 'join': return join();
      case 'clear': return clearFilters();
      case 'retry': return refresh();
      case 'share': return copy(location.origin + location.pathname + '?team=' + current.id, t('shared'));
      case 'explore': location.hash = 'explore'; break;
      case 'help': return help();
      case 'key': return showKey();
      case 'copy-key': return copy(identity(), t('keyCopied'));
      case 'accept': case 'decline': case 'delete': case 'toggle': case 'withdraw':
        return manage(action, id);
    }
  } catch (error) { notify(error.message); }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  hideFilters();
  if (languages.open) {
    languages.open = false;
    languages.querySelector('summary').focus();
  }
});
dialog.addEventListener('cancel', e => { if (inFlight) e.preventDefault(); });
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  document.documentElement.classList.remove('modal-open');
  if (dialog.contains(notice)) {
    notice.hidden = true;
    document.body.append(notice);
  }
  dialog.replaceChildren();
  current = null;
  if (location.search) history.replaceState(null, '', location.pathname + location.hash);
});
window.addEventListener('hashchange', navigate);
window.addEventListener('focus', () => { if (!dialog.open && !loading) refresh(); });

// Login syncs only bookmark IDs. The device management key stays independent.
const account = mountUniGun({
  site: 'team', root: $('#unigun'), lang: document.documentElement.dataset.locale,
  read: () => JSON.parse(localStorage.getItem(savedName) || '[]'),
  write: ids => localStorage.setItem(savedName, JSON.stringify(ids)),
  valid: id => templateIds.has(id) || teamId.test(id),
  onChange(ids, user) {
    const missing = view === 'saved' && [...ids].some(id => teamId.test(id) &&
      !saved.has(id) && !teams.some(team => team.id === id));
    saved = ids;
    if (view === 'saved') $('#personal-info').textContent = t(user ? 'syncedHint' : 'savedHint');
    const button = dialog.querySelector('.fav');
    if (button) button.setAttribute('aria-pressed', String(saved.has(button.dataset.id)));
    if (missing) refresh();
    else renderResults();
  }
});

navigate();
const linkedTeam = new URLSearchParams(location.search).get('team');
if (linkedTeam && /^[0-9a-f-]{36}$/.test(linkedTeam)) showTeam(linkedTeam);

const eventNames = new Map([
  ['全国大学生能源经济学术创意大赛', 'event1'],
  ['同济大学大学生物理学术竞赛（TJPT）', 'event2'],
  ['蓝桥杯：软件、电子、人工智能及鸿蒙专项', 'event3'],
  ['全国大学生生命科学竞赛（科学探究类）', 'event4'],
  ['米兰设计周：“数智融境，风物新语”文创创新实践设计大赛', 'event5'],
  ['米兰设计周：第二届乡村新消费暨 OPC 创新实践大赛', 'event6'],
  ['2027 红点设计概念奖', 'event7'],
  ['2027 美国大学生数学建模竞赛 MCM/ICM', 'event8'],
  ['全国大学生金相技能大赛', 'event9'],
  ['蓝桥杯：视觉艺术设计、数字科技创新', 'event10']
]);
const eventStages = new Map([
  ['全国报名', 'national'], ['复赛报名', 'round2'], ['线上投稿', 'onlineSubmission'],
  ['早鸟报名', 'early'], ['常规报名', 'regular'], ['后期报名', 'late'], ['高校报名截止', 'college']
]);

async function loadCalendar() {
  const events = $('#events');
  try {
    const r = await fetch('https://events.hachile.org/data.json', { signal: AbortSignal.timeout(8000) });
    const { events: schedule } = await r.json();
    const upcoming = schedule
      .filter(e => e.kind === '竞赛' && /报名|投稿|材料截止/.test(e.stage) && /^https:\/\//.test(e.source))
      .map(e => ({ ...e, due: e.end || e.start }))
      .filter(e => e.due.length === 10 ? e.due >= chinaDay() : Date.parse(e.due) >= Date.now())
      .sort((a, b) => a.due.localeCompare(b.due))
      .slice(0, 4);
    events.innerHTML = upcoming.map(e => {
      const [year, , day] = e.due.slice(0, 10).split('-');
      const title = e.title.replace(/^第[一二三四五六七八九十百]+届/, '');
      const event = eventNames.get(title);
      const stage = eventStages.get(e.stage) ??
        (e.stage.includes('材料') ? 'materials' : e.stage.includes('投稿') ? 'submission' : 'registration');
      const cutoff = document.documentElement.lang === 'zh-CN'
        ? (e.stage.endsWith('截止') ? e.stage : e.stage + '截止') : t(stage);
      const time = e.due.length > 10 ? e.due.slice(11, 16) : '';
      return `<a class="event" href="${esc(e.source)}" target="_blank" rel="noopener noreferrer">
        <time datetime="${esc(e.due)}"><strong>${esc(day)}</strong>${esc(formatDate(e.due.slice(0, 10), 'month'))}</time>
        <span><strong title="${esc(event ? t(event) : e.title)}">${esc(event ? t(event) : title)}</strong><small>${esc(year)} ${esc(cutoff)} ${esc(time)}</small></span>
      </a>`;
    }).join('') || `<p class="muted">${tx('noEvents')}</p>`;
  } catch {
    events.innerHTML = `<a class="calendar-fallback" href="https://events.hachile.org/">${tx('eventLink')}</a>`;
  }
}

loadCalendar();
