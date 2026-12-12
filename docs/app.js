import { categories, campuses, chinaDay, teamStatus } from './options.js';
import { ideas } from './ideas.js';
import { icon } from './icons.js';
import { esc, options, card, compose, detail, joinForm } from './views.js';

const $ = selector => document.querySelector(selector);
const dialog = $('#dialog');
const notice = $('#notice');
const query = $('#query');
const filters = $('#filters');
const board = $('#results');
const homeApi = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ? '' : 'https://team-api.hachile.org';
const keyName = 'tongji-team-key-v1';
const savedName = 'tongji-team-stars-v1';
const categoryIcons = ['grid', 'trophy', 'flask', 'rocket', 'bag', 'book', 'more'];
let saved = new Set();
let view = 'explore';
let category = '全部';
let mineTab = '我发布的';
let teams = [];
let mine = { created: [], applied: [] };
let error = '';
let current;
let loading = true;
let inFlight = false;
let requestNumber = 0;
let noticeTimer;
let filter = { campus: '', include: 'all', order: 'newest' };

try {
  const ids = JSON.parse(localStorage.getItem(savedName) || '[]');
  if (Array.isArray(ids)) saved = new Set(ids.filter(id => typeof id === 'string'));
} catch { /* The public board remains readable without browser storage. */ }

function identity(create = false) {
  try {
    const key = localStorage.getItem(keyName);
    if (key && /^[0-9a-f]{64}$/.test(key)) return key;
    if (!create) return '';
    const fresh = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(keyName, fresh);
    return fresh;
  } catch {
    if (create) throw new Error('需要允许浏览器本地存储才能管理招募和申请');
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
    throw new Error('暂时连不上组队服务，请检查网络后重试');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || '请求失败，请稍后重试');
  return result;
}

function notify(message) {
  clearTimeout(noticeTimer);
  (dialog.open ? dialog : document.body).append(notice);
  notice.textContent = message;
  notice.hidden = false;
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 2800);
}

async function copy(text, message = '已复制') {
  try {
    await navigator.clipboard.writeText(text);
    notify(message);
  } catch {
    window.prompt('请手动复制', text);
  }
}

function changeStar(id) {
  const changed = new Set(saved);
  if (changed.has(id)) changed.delete(id);
  else changed.add(id);
  try { localStorage.setItem(savedName, JSON.stringify([...changed])); }
  catch { return notify('请允许本地存储后收藏'); }
  saved = changed;
  const active = saved.has(id);
  const button = dialog.querySelector('.fav');
  if (button) button.setAttribute('aria-pressed', String(active));
  notify(active ? '已加入我的收藏' : '已取消收藏');
  renderResults();
}

function choiceBar() {
  const personal = view === 'mine';
  const choices = personal ? ['我发布的', '我申请的'] : ['全部', ...categories];
  $('#choices').innerHTML = choices.map((value, index) =>
    `<button aria-pressed="${value === (personal ? mineTab : category)}">${personal ? '' : icon(categoryIcons[index])}${value}</button>`
  ).join('');
  $('.filter-area').hidden = personal;
}

function grid(items) {
  return `<div class="project-grid">${items.map(item => card(item, saved.has(item.id))).join('')}</div>`;
}

function emptyState(title, action, text) {
  return `<div class="panel empty"><h3>${esc(title)}</h3><button class="secondary" data-action="${action}">${text}</button></div>`;
}

function matches(item) {
  if (category !== '全部' && item.category !== category) return false;
  const content = [item.title, item.goal, item.description, item.skills, item.category, item.campus, item.leader]
    .join(' ').toLowerCase();
  return query.value.trim().toLowerCase().split(/\s+/).every(term => content.includes(term));
}

function renderResults() {
  board.setAttribute('aria-busy', String(loading));
  const filterOn = filter.campus || filter.include !== 'all' || filter.order !== 'newest';
  $('#filter-btn').classList.toggle('applied', !!filterOn);
  const hints = [query.value.trim() && `“${query.value.trim()}”`, filter.campus,
    filter.include === 'recruiting' && '只看招募', filter.include === 'ideas' && '只看模板',
    filter.order === 'closing' && '即将截止'].filter(Boolean);
  $('#filter-state').innerHTML = hints.length ? `<span>${esc(hints.join(' / '))}</span><button data-action="clear">清除筛选 ${icon('close')}</button>` : '';
  const retry = error ? `<p class="retry">${esc(error)}<button data-action="retry">重新加载</button></p>` : '';
  if (view === 'mine') {
    const entries = mineTab === '我发布的' ? mine.created : mine.applied;
    const isOwner = mineTab === '我发布的';
    board.innerHTML = retry || (loading ? '<p class="loading">正在查看组队记录…</p>' :
      entries.length ? grid(entries) : emptyState(isOwner ? '你还没有发布过招募' : '你还没有申请加入队伍',
        isOwner ? 'publish' : 'explore', isOwner ? '发布招募' : '去找队伍'));
    return;
  }
  const eligible = item => matches(item) && (view !== 'saved' || saved.has(item.id));
  const list = filter.include === 'ideas' ? [] : teams.filter(item => eligible(item) &&
    (!filter.campus || item.campus === filter.campus || item.campus === '不限校区'));
  if (filter.order === 'closing') list.sort((a, b) => a.deadline.localeCompare(b.deadline));
  const templates = filter.include === 'recruiting' || filter.campus ? [] : ideas.filter(eligible);
  let html = retry;
  if (list.length) {
    html += `<div class="list-title"><h2>${view === 'saved' ? '收藏的队伍' : '正在招募'}</h2><span>${list.length} 支队伍</span></div>${grid(list)}`;
  }
  if (templates.length) {
    const hint = !list.length && !error && !loading && view === 'explore' && filter.include === 'all'
      ? (query.value.trim() || category !== '全部' ? '没有匹配的招募，可从模板发起' : '暂无公开招募，选个模板发起组队') : '选用后可以自由修改';
    html += `<div class="list-title"><h2>组队模板</h2><span>${hint}</span></div>${grid(templates)}`;
  }
  if (!html) {
    if (loading) html = '<p class="loading">正在查找队伍…</p>';
    else if (view === 'saved' && !saved.size) html = emptyState('点击爱心，收藏队伍和组队模板', 'explore', '去逛广场');
    else html = emptyState('没有符合条件的队伍', 'clear', '清除筛选');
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
        const missing = [...saved].filter(id => /^[\da-f-]{36}$/.test(id) && !result.teams.some(t => t.id === id));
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
  category = '全部';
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
  $('#personal-title').textContent = view === 'mine' ? '我的组队' : '我的收藏';
  $('#personal-info').textContent = view === 'mine' ? '在这里查看申请进度、管理队伍。换设备前请先保存管理码。' : '收藏的队伍和模板保存在当前浏览器中。';
  mineTab = '我发布的';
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
    <button class="dismiss" data-action="close" aria-label="关闭">${icon('close')}</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
  document.documentElement.classList.add('modal-open');
  dialog.scrollTop = 0;
  dialog.querySelector('.dismiss').focus({ preventScroll: true });
}

function beginEdit(seed, editing = false) {
  const id = editing ? seed.id : crypto.randomUUID();
  showDialog(editing ? '编辑招募' : seed ? '使用模板发布招募' : '发布招募', compose(seed, editing));
  const form = $('#publish-form');
  form.onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    data.members = Number(data.members);
    data.capacity = Number(data.capacity);
    data.id = id;
    const accepted = editing ? seed.filled - seed.members : 0;
    if (data.members >= data.capacity || data.members + accepted > data.capacity) {
      form.querySelector('.error').textContent = '请核对队伍总人数和已有人数';
      return;
    }
    save(async () => {
      await api(editing ? '/teams/' + id : '/teams', editing ? 'PATCH' : 'POST', data);
      if (!editing) {
        if (view !== 'mine') {
          history.replaceState(null, '', location.pathname + '#explore');
          navigate({ keepDialog: true });
        } else mineTab = '我发布的';
        choiceBar();
      }
      await showTeam(id);
      notify(editing ? '招募已更新' : '发布成功，可以分享招募链接了');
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
  showDialog('队伍详情', '<div class="dialog-body loading">正在加载队伍…</div>');
  const pending = dialog.querySelector('.loading');
  try {
    const { team } = await api('/teams/' + id);
    if (!dialog.open || !pending.isConnected) return;
    current = team;
    showDialog(team.mine ? '管理队伍' : '队伍详情', detail(team, saved.has(id)));
  } catch (e) {
    if (dialog.open && pending.isConnected) showDialog('队伍详情', `<div class="dialog-body retry">${esc(e.message)}<button data-action="detail" data-id="${esc(id)}">重新加载</button></div>`);
  }
}

function join() {
  const id = current.id;
  showDialog('申请加入', joinForm(current));
  $('#join-form').onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    save(async () => {
      await api('/teams/' + id + '/applications', 'POST', data);
      await showTeam(id);
      notify('已提交，可在「我的组队」查看进度');
    });
  };
}

function showKey() {
  const key = identity(true);
  showDialog('管理码', `<form id="key-form" class="dialog-form">
    <div class="dialog-body fields">
      <p class="full">管理码可以恢复你发布的招募和入队申请。请妥善保存，任何持码人都能管理这些记录并查看已交换的联系方式。</p>
      <button class="secondary full" type="button" data-action="copy-key">${icon('copy')}复制我的管理码</button>
      <label class="full">在这台设备上恢复记录<input type="password" placeholder="粘贴原设备的管理码" name="key" required minlength="64" maxlength="64" autocomplete="off"></label>
      <p class="full help">导入前请保存当前管理码。两台设备的记录不会合并。</p>
    </div><div class="dialog-foot"><p role="alert" class="error"></p><button type="submit" class="primary">导入管理码</button></div>
  </form>`);
  $('#key-form').onsubmit = async e => {
    e.preventDefault();
    const next = e.currentTarget.elements.key.value.trim().toLowerCase();
    await save(async () => {
      if (!/^[0-9a-f]{64}$/.test(next)) throw new Error('管理码格式有误');
      const result = await api('/me', 'GET', null, next);
      if (!result.created.length && !result.applied.length) throw new Error('此管理码下没有组队记录');
      if (key !== next && !confirm('确认切换到导入的管理码？请确保已保存当前管理码。')) return;
      localStorage.setItem(keyName, next);
      mine = result;
      mineTab = result.created.length ? '我发布的' : '我申请的';
      choiceBar();
      dialog.close();
      notify('已恢复组队记录');
    });
  };
}

function help() {
  showDialog('使用说明与隐私', `<div class="dialog-body">
    <h3>怎样找到队友？</h3><p>在广场搜索项目或技能，在队伍详情中提交申请。模板仅供发起新项目时参考。申请通过后，请在「我的组队」查看联系方式，主动联系对方。</p>
    <h4>哪些信息会公开？</h4><p>项目介绍、技能、校区和队长昵称公开展示，请勿在这些字段写入私人信息。入队申请只向队长和申请人展示，双方通过申请后才能看到彼此的联系方式。</p>
    <h4>如何管理记录？</h4><p>本平台由学生独立维护，未核验校内身份。记录保存在云端，浏览器持有管理码。清除数据或更换设备前，请到「我的组队」保存管理码。申请人可以撤回或退出，队长可以结束或删除招募。删除招募将同时删除相关申请。</p>
    <p>招募截止时间按北京时间当天结束计算。发现不当信息请附上队伍链接，<a href="https://home.hachile.org/#contact" rel="noopener noreferrer" target="_blank">联系站长</a>。</p>
  </div>`);
}

function manage(action, id) {
  const teamPath = '/teams/' + current.id;
  const confirmations = {
    delete: '删除整条招募和所有入队申请？删除后无法恢复。',
    withdraw: current.application?.state === 'accepted' ? '退出队伍并释放名额？' : '确认撤回申请？',
    decline: '确认婉拒这位申请人？',
    accept: '通过申请后双方将看到对方的联系方式，并占用一个名额。确认通过？',
    toggle: current.closed ? '确认重新开始招募？' : '结束后将从广场下架，已通过的队友仍能查看联系方式。确认结束招募？'
  };
  if (action === 'toggle' && current.closed && current.deadline < chinaDay()) return notify('请先编辑招募，更新截止日期');
  if (!confirm(confirmations[action])) return;
  save(async () => {
    if (action === 'delete') {
      await api(teamPath, 'DELETE');
      if (saved.has(current.id)) changeStar(current.id);
      dialog.close();
      notify('招募和相关申请已删除');
      return;
    }
    if (action === 'toggle') await api(teamPath, 'PATCH', { closed: !current.closed });
    else if (action === 'withdraw') await api('/applications/' + id, 'DELETE');
    else await api('/applications/' + id, 'PATCH', { state: action === 'accept' ? 'accepted' : 'declined' });
    await showTeam(current.id);
    notify('操作成功');
  });
}

function hideFilters() {
  filters.hidden = true;
  $('#filter-btn').setAttribute('aria-expanded', 'false');
}

function search() {
  category = '全部';
  choiceBar();
  renderResults();
  if (matchMedia('(max-width: 740px)').matches) {
    query.blur();
    $('.toolbar').scrollIntoView({ block: 'start' });
  }
}

document.querySelectorAll('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon));
filters.elements.campus.innerHTML = '<option value="">所有校区</option>' + options(campuses.filter(c => c !== '不限校区'));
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
$('.suggestions').onclick = e => {
  if (!e.target.matches('button')) return;
  query.value = e.target.textContent;
  search();
};
$('#choices').onclick = e => {
  const button = e.target.closest('button');
  if (!button) return;
  if (view === 'mine') mineTab = button.textContent;
  else category = button.textContent;
  $('#choices').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  renderResults();
};
document.addEventListener('click', e => {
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
      case 'share': return copy(location.origin + location.pathname + '?team=' + current.id, '招募链接已复制');
      case 'explore': location.hash = 'explore'; break;
      case 'help': return help();
      case 'key': return showKey();
      case 'copy-key': return copy(identity(), '管理码已复制，请妥善保存');
      case 'accept': case 'decline': case 'delete': case 'toggle': case 'withdraw':
        return manage(action, id);
    }
  } catch (error) { notify(error.message); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') hideFilters(); });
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

navigate();
const linkedTeam = new URLSearchParams(location.search).get('team');
if (linkedTeam && /^[0-9a-f-]{36}$/.test(linkedTeam)) showTeam(linkedTeam);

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
      const [year, month, day] = e.due.slice(0, 10).split('-');
      const title = e.title.replace(/^第[一二三四五六七八九十百]+届/, '');
      const stage = e.stage.endsWith('截止') ? e.stage : e.stage + '截止';
      const time = e.due.length > 10 ? e.due.slice(11, 16) : '';
      return `<a class="event" href="${esc(e.source)}" target="_blank" rel="noopener noreferrer">
        <time datetime="${esc(e.due)}"><strong>${esc(day)}</strong>${Number(month)} 月</time>
        <span><strong title="${esc(e.title)}">${esc(title)}</strong><small>${esc(year)} 年 ${esc(stage)} ${esc(time)}</small></span>
      </a>`;
    }).join('') || '<p class="muted">近期暂无报名日程</p>';
  } catch {
    events.innerHTML = '<a class="calendar-fallback" href="https://events.hachile.org/">打开同济活动日历查看赛事</a>';
  }
}

loadCalendar();
