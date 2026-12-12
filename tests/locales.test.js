import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { templates } from '../docs/ideas.js';

const paths = { zh: '/', fz: '/fz/', en: '/en/', ja: '/ja/', ko: '/ko/', de: '/de/', fr: '/fr/', it: '/it/' };
const read = path => readFileSync(new URL('../docs/' + path, import.meta.url), 'utf8');
const source = JSON.parse(read('locales/zh.json'));
const tokens = value => (value.match(/\{\w+\}/g) || []).sort();
const orderedKeys = obj => Object.keys(obj).sort();

for (const [locale, path] of Object.entries(paths)) {
  test(`${path} has complete messages, working template values and all language links`, () => {
    const messages = JSON.parse(read(`locales/${locale}.json`));
    assert.deepEqual(orderedKeys(messages), orderedKeys(source));
    for (const [key, original] of Object.entries(source)) {
      if (typeof original !== 'string') continue;
      assert.ok(messages[key].trim(), key);
      assert.deepEqual(tokens(messages[key]), tokens(original), key);
    }
    assert.match(messages.headline, /^[^\[\]]*\[[^\[\]]+\][^\[\]]*$/);
    assert.deepEqual(orderedKeys(messages.templates), templates.map(t => t.id).sort());
    for (const { id } of templates) {
      const { title, goal, skills, description } = messages.templates[id];
      assert.ok(title.length >= 2 && title.length <= 48, id);
      assert.ok(goal.length >= 2 && goal.length <= 80, id);
      assert.ok(description.length >= 5 && description.length <= 800, id);
      const tags = skills.split(/[\s，,、；;]+/);
      assert.ok(skills.length <= 80 && tags.length <= 5 && tags.every(tag => tag.length && tag.length <= 16), id);
    }
    const html = read(path.slice(1) + 'index.html');
    assert.match(html, /id="unigun"/);
    assert.match(html, /href="#saved"/);
    assert.match(messages.syncedHint, /UniGun/);
    assert.match(read(path.slice(1) + 'terms.html'), /UniGun/);
    assert.ok(html.includes(`data-locale="${locale}"`));
    assert.ok(html.includes(`rel="canonical" href="https://team.hachile.org${path}"`));
    assert.deepEqual([...html.matchAll(/<a href="([^"]+)" lang=/g)].map(match => match[1]), Object.values(paths));
    assert.doesNotMatch(html, /href="https?:\/\/(?:home\.|www\.)?hachile\.org[\/"]/);
    assert.doesNotMatch(html, /\{\{\w+\}\}/);
  });
}
