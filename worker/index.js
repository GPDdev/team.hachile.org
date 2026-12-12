import { campuses, categories, chinaDay } from '../docs/options.js';

const DAY = 86400000;
const UUID = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
const openTeam = 'closed = 0 AND deadline >= ? AND filled < capacity';
const publicFields = `t.id, t.title, t.category, t.campus, t.skills, t.goal, t.description,
  t.leader, t.members, t.capacity, t.filled, t.deadline, t.closed, t.created_at`;

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function check(condition, status, message) {
  if (!condition) throw new RequestError(status, message);
}

function field(value, label, limit, min = 1) {
  check(typeof value === 'string', 400, '请填写' + label);
  const text = value.normalize('NFC').replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim();
  check(text.length >= min && text.length <= limit, 400, `${label}应为 ${min} 至 ${limit} 个字符`);
  return text;
}

function teamFields(data) {
  check(categories.includes(data.category), 400, '请选择项目类型');
  check(campuses.includes(data.campus), 400, '请选择校区');
  check(Number.isInteger(data.members) && Number.isInteger(data.capacity) &&
    data.members >= 1 && data.members < data.capacity && data.capacity <= 30, 400, '总人数须大于已有人数，最多 30 人');
  const day = data.deadline;
  check(typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    day >= chinaDay() && day <= chinaDay(Date.now() + 365 * DAY) &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day, 400, '截止日期请选择今天起一年内的有效日期');
  const skills = [...new Set(field(data.skills, '所需技能', 80).split(/[\s，,、；;]+/).filter(Boolean))];
  check(skills.length >= 1 && skills.length <= 5 && skills.every(s => s.length <= 16), 400, '请填写 1 至 5 项技能，每项最多 16 个字符');
  return [
    field(data.title, '项目名称', 48, 2), data.category, data.campus, skills.join(' '),
    field(data.goal, '组队目标', 80, 2), field(data.description, '招募说明', 800, 5),
    data.members, data.capacity, day, field(data.leader, '昵称', 20), field(data.contact, '联系方式', 80, 3)
  ];
}

async function identify(request) {
  const token = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('Authorization') || '')?.[1];
  if (!token) return null;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

async function getTeam(db, id, user) {
  const team = await db.prepare(`SELECT ${publicFields}, t.owner_hash = ? AS mine
    FROM roster t WHERE t.id = ?`).bind(user || '', id).first();
  check(team, 404, '招募已删除或链接无效');
  if (team.mine) {
    const owner = await db.prepare('SELECT contact FROM teams WHERE id = ?').bind(id).first();
    team.contact = owner.contact;
    const applications = await db.prepare(`SELECT id, name, message, state, created_at,
      CASE WHEN state = 'accepted' THEN contact END AS contact
      FROM applications WHERE team_id = ? ORDER BY created_at DESC`).bind(id).all();
    team.applications = applications.results;
  } else if (user) {
    team.application = await db.prepare(`SELECT a.id, a.state, a.message, a.name,
      CASE WHEN a.state = 'accepted' THEN t.contact END AS contact
      FROM applications a JOIN teams t ON a.team_id = t.id
      WHERE t.id = ? AND a.applicant_hash = ?`).bind(id, user).first();
  }
  return { team };
}

async function dashboard(db, user) {
  const [created, applied] = await db.batch([
    db.prepare(`SELECT ${publicFields},
      (SELECT count(*) FROM applications WHERE team_id = t.id AND state = 'pending') AS pending
      FROM roster t WHERE t.owner_hash = ? ORDER BY t.created_at DESC`).bind(user),
    db.prepare(`SELECT ${publicFields}, a.state AS applied
      FROM roster t JOIN applications a ON a.team_id = t.id
      WHERE a.applicant_hash = ? ORDER BY a.created_at DESC`).bind(user)
  ]);
  return { created: created.results, applied: applied.results };
}

async function createTeam(db, user, data) {
  check(typeof data.id === 'string' && UUID.test(data.id), 400, '请刷新后重试');
  const fields = teamFields(data);
  const result = await db.prepare(`INSERT INTO teams (id, owner_hash, created_at, title, category,
    campus, skills, goal, description, members, capacity, deadline, leader, contact)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE (SELECT count(*) FROM roster WHERE owner_hash = ? AND ${openTeam}) < 10
    ON CONFLICT (id) DO NOTHING`).bind(data.id, user, Date.now(), ...fields, user, chinaDay()).run();
  if (!result.meta.changes) {
    const existing = await db.prepare('SELECT id FROM teams WHERE id = ? AND owner_hash = ?').bind(data.id, user).first();
    check(existing, 409, '同时最多发布 10 条招募，请先结束已有招募');
  }
  return { id: data.id };
}

async function changeTeam(db, id, user, method, data) {
  let result;
  if (method === 'DELETE') {
    result = await db.prepare('DELETE FROM teams WHERE id = ? AND owner_hash = ?').bind(id, user).run();
  } else if (typeof data.closed === 'boolean') {
    result = await db.prepare('UPDATE teams SET closed = ? WHERE id = ? AND owner_hash = ?')
      .bind(Number(data.closed), id, user).run();
  } else {
    const fields = teamFields(data);
    result = await db.prepare(`UPDATE teams SET title=?, category=?, campus=?, skills=?, goal=?,
      description=?, members=?, capacity=?, deadline=?, leader=?, contact=?
      WHERE id=? AND owner_hash=? AND ? + (SELECT count(*) FROM applications
        WHERE team_id=? AND state='accepted') <= ?`)
      .bind(...fields, id, user, data.members, id, data.capacity).run();
  }
  check(result.meta.changes === 1, 409, '请检查管理权限、队伍总人数和已通过人数');
  return { id };
}

async function apply(db, teamId, user, data) {
  const name = field(data.name, '昵称', 20);
  const contact = field(data.contact, '联系方式', 80, 3);
  const message = field(data.message, '申请说明', 500, 5);
  const id = crypto.randomUUID();
  // Capacity and ownership are checked in the same statement as the insert.
  const result = await db.prepare(`INSERT INTO applications (id, team_id, applicant_hash, name, contact, message, created_at)
    SELECT ?, id, ?, ?, ?, ?, ? FROM roster
    WHERE id = ? AND owner_hash != ? AND ${openTeam}
    ON CONFLICT (team_id, applicant_hash) DO NOTHING`)
    .bind(id, user, name, contact, message, Date.now(), teamId, user, chinaDay()).run();
  if (!result.meta.changes) {
    const previous = await db.prepare('SELECT id FROM applications WHERE team_id = ? AND applicant_hash = ?')
      .bind(teamId, user).first();
    check(previous, 409, '队伍已满、已结束或无法申请自己的队伍');
    return { id: previous.id };
  }
  return { id };
}

async function processApplication(db, id, user, method, data) {
  if (method === 'DELETE') {
    const removed = await db.prepare('DELETE FROM applications WHERE id = ? AND applicant_hash = ?')
      .bind(id, user).run();
    check(removed.meta.changes, 404, '申请不存在或已撤回');
    return { id };
  }
  check(['accepted', 'declined'].includes(data.state), 400, '请选择通过或婉拒');
  // SQLite serializes writes. Recount accepted members while updating the requested row.
  const result = await db.prepare(`UPDATE applications SET state = ? WHERE id = ? AND state = 'pending'
    AND team_id IN (SELECT id FROM roster WHERE owner_hash = ? AND (? = 'declined' OR (${openTeam})))`)
    .bind(data.state, id, user, data.state, chinaDay()).run();
  check(result.meta.changes === 1, 409, '队伍招募已结束、已满员或申请已处理，请刷新查看');
  return { id };
}

async function readInput(request) {
  check(request.headers.get('content-type')?.split(';')[0] === 'application/json', 415, '请使用 JSON 提交');
  check(Number(request.headers.get('content-length')) <= 16384, 413, '内容过长');
  const text = await request.text();
  check(text.length <= 8192, 413, '内容过长');
  let value;
  try { value = JSON.parse(text); } catch { throw new RequestError(400, '提交格式有误'); }
  check(value && typeof value === 'object' && !Array.isArray(value), 400, '提交格式有误');
  return value;
}

async function route(request, env) {
  const { pathname } = new URL(request.url);
  const method = request.method;
  const db = env.DB;
  if (method === 'GET' && pathname === '/api/teams') {
    const rows = await db.prepare(`SELECT ${publicFields} FROM roster t WHERE ${openTeam}
      ORDER BY t.created_at DESC`).bind(chinaDay()).all();
    return { teams: rows.results };
  }
  const user = await identify(request);
  const team = pathname.match(/^\/api\/teams\/([a-f0-9-]{36})$/);
  if (method === 'GET' && team) return getTeam(db, team[1], user);
  check(user, 401, '请在原浏览器操作或导入管理码');
  if (method === 'GET' && pathname === '/api/me') return dashboard(db, user);
  if (method === 'GET') throw new RequestError(404, '地址不存在');
  if (env.WRITES) {
    const rate = await env.WRITES.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' });
    check(rate.success, 429, '操作频繁，请稍后再试');
  }
  const data = method === 'DELETE' ? null : await readInput(request);
  if (method === 'POST' && pathname === '/api/teams') return createTeam(db, user, data);
  if (team && ['PATCH', 'DELETE'].includes(method)) return changeTeam(db, team[1], user, method, data);
  const application = pathname.match(/^\/api\/teams\/([a-f0-9-]{36})\/applications$/);
  if (application && method === 'POST') return apply(db, application[1], user, data);
  const review = pathname.match(/^\/api\/applications\/([a-f0-9-]{36})$/);
  if (review && ['PATCH', 'DELETE'].includes(method)) return processApplication(db, review[1], user, method, data);
  throw new RequestError(404, '地址不存在');
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    // Wrangler's development proxy rewrites both the host and Origin for local assets.
    const allowed = env.SITE_ORIGIN === 'same-origin' ? new URL(request.url).origin : env.SITE_ORIGIN;
    const headers = { 'Cache-Control': 'private, no-store', 'Vary': 'Origin', 'X-Content-Type-Options': 'nosniff' };
    if (origin === allowed) {
      headers['Access-Control-Allow-Origin'] = origin;
    } else if (origin || request.method !== 'GET') {
      return Response.json({ error: '请从组队广场访问' }, { status: 403, headers });
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: {
        ...headers, 'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400'
      } });
    }
    try {
      return Response.json(await route(request, env), { headers });
    } catch (error) {
      if (error instanceof RequestError) return Response.json({ error: error.message }, { status: error.status, headers });
      console.error('Request failed:', error.name, new URL(request.url).pathname);
      return Response.json({ error: '服务暂时不可用，请稍后重试' }, { status: 500, headers });
    }
  }
};
