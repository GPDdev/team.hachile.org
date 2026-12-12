import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from '../worker/index.js';
import { chinaDay } from '../docs/options.js';

const origin = 'https://team.hachile.org';
const leader = 'a'.repeat(64);
const first = 'b'.repeat(64);
const second = 'c'.repeat(64);
const team = {
  id: crypto.randomUUID(), title: '机器人项目', category: '科研', campus: '嘉定校区', skills: 'Python， ROS',
  goal: '搭建移动平台', description: '招募有兴趣的同学一起完成实验', leader: '队长',
  contact: 'leader@example.org', capacity: 2, members: 1, deadline: chinaDay()
};
const applicant = { name: '小明', contact: 'applicant@example.org', message: '我能负责视觉开发' };
const teamUrl = '/teams/' + team.id;
const join = teamUrl + '/applications';

function setup() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../worker/migrations/0001_teams.sql', import.meta.url), 'utf8'));
  const DB = {
    prepare(sql) {
      const query = sqlite.prepare(sql);
      return {
        bind(...args) {
          return {
            first: () => query.get(...args) || null,
            all: () => ({ results: query.all(...args) }),
            run: () => ({ meta: query.run(...args) })
          };
        }
      };
    },
    batch: statements => statements.map(s => s.all())
  };
  const env = { SITE_ORIGIN: origin, DB };
  async function call(path, token, method = 'GET', body, source = origin) {
    const headers = { Origin: source, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const request = new Request('https://team-api.hachile.org/api' + path, {
      method, headers, body: JSON.stringify(body)
    });
    const response = await worker.fetch(request, env);
    return { status: response.status, ...await response.json() };
  }
  return { call, sqlite, env };
}

test('public listings and pending applications keep both contacts private', async () => {
  const { call } = setup();
  assert.equal((await call('/teams', leader, 'POST', team)).id, team.id);
  assert.equal((await call('/teams', leader, 'POST', team)).id, team.id);
  const list = await call('/teams');
  assert.equal(list.teams.length, 1);
  assert.equal(list.teams[0].skills, 'Python ROS');
  assert.doesNotMatch(JSON.stringify(list), /contact|hash|example\.org/);
  assert.equal((await call(join, leader, 'POST', applicant)).status, 409);
  const { id } = await call(join, first, 'POST', applicant);
  assert.ok(id);
  assert.equal((await call(join, first, 'POST', applicant)).id, id);
  assert.equal((await call(teamUrl, first)).team.application.contact, null);
  assert.equal((await call(teamUrl, leader)).team.applications[0].contact, null);
  assert.equal((await call('/me', leader)).created[0].pending, 1);
  assert.equal((await call('/me', first)).applied[0].applied, 'pending');
  const stranger = await call(teamUrl, second);
  assert.equal(stranger.team.application, null);
  assert.doesNotMatch(JSON.stringify(stranger), /contact|applications|example\.org|hash/);
  assert.equal((await call('/applications/' + id, second, 'PATCH', { state: 'accepted' })).status, 409);
});

test('only one applicant can take the last seat, withdrawal frees it, deletion cascades', async () => {
  const { call, sqlite } = setup();
  await call('/teams', leader, 'POST', team);
  const a = await call(join, first, 'POST', applicant);
  const b = await call(join, second, 'POST', applicant);
  const review = id => call('/applications/' + id, leader, 'PATCH', { state: 'accepted' });
  const results = await Promise.all([review(a.id), review(b.id)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const winner = results[0].status === 200 ? first : second;
  const winningId = winner === first ? a.id : b.id;
  assert.equal((await call(teamUrl, winner)).team.application.contact, team.contact);
  assert.equal((await call(teamUrl, leader)).team.applications.find(row => row.id === winningId).contact, applicant.contact);
  assert.equal((await call('/teams')).teams.length, 0);
  assert.equal((await call('/applications/' + winningId, leader, 'DELETE')).status, 404);
  assert.equal((await call('/applications/' + winningId, winner, 'DELETE')).status, 200);
  assert.equal((await call('/teams')).teams[0].filled, 1);
  assert.equal((await call(teamUrl, second, 'DELETE')).status, 409);
  assert.equal((await call(teamUrl, leader, 'DELETE')).status, 200);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM applications').get().n, 0);
});

test('editing, closing, rejecting and expiry respect roles and Shanghai dates', async () => {
  const { call, sqlite } = setup();
  assert.equal(chinaDay(Date.parse('2026-12-12T16:00:00Z')), '2026-12-13');
  await call('/teams', leader, 'POST', team);
  assert.equal((await call(teamUrl, first, 'PATCH', { closed: true })).status, 409);
  assert.equal((await call(teamUrl, leader, 'PATCH', { ...team, title: '改名测试' })).status, 200);
  assert.equal((await call(teamUrl)).team.title, '改名测试');
  await call(teamUrl, leader, 'PATCH', { closed: true });
  assert.equal((await call(join, first, 'POST', applicant)).status, 409);
  await call(teamUrl, leader, 'PATCH', { closed: false });
  const { id } = await call(join, first, 'POST', applicant);
  assert.equal((await call('/applications/' + id, leader, 'PATCH', { state: 'declined' })).status, 200);
  assert.equal((await call(teamUrl, first)).team.application.contact, null);
  sqlite.exec("UPDATE teams SET deadline='2020-01-01'");
  assert.equal((await call('/teams')).teams.length, 0);
  assert.equal((await call(join, second, 'POST', applicant)).status, 409);
});

test('origin, identity, rate limits and input validation apply to writes', async () => {
  const { call, env } = setup();
  assert.equal((await call('/teams', first, 'POST', team, 'https://other.example')).status, 403);
  assert.equal((await call('/teams', null, 'POST', team)).status, 401);
  assert.equal((await call('/me', 'bad')).status, 401);
  for (const changes of [{ members: 2 }, { capacity: 31 }, { title: '' }, { skills: ', ,' },
    { category: 'invalid' }, { deadline: '2000-01-01' }, { deadline: '2027-02-30' }]) {
    assert.equal((await call('/teams', leader, 'POST', { ...team, ...changes })).status, 400);
  }
  env.WRITES = { limit: async () => ({ success: false }) };
  assert.equal((await call('/teams', leader, 'POST', team)).status, 429);
});
