import { categories, campuses } from './options.js';

const { lang, dataset } = document.documentElement;
const bundle = new URL(`./locales/${dataset.locale}.json`, import.meta.url);
export const messages = await fetch(bundle).then(response => response.json());

export function t(key, values = {}) {
  return messages[key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
}

// Use the same stored values and filter keys in every language.
const categoryKeys = ['competition', 'research', 'innovation', 'startup', 'coursework', 'other'];
const campusKeys = ['anyCampus', 'siping', 'jiading', 'zhangwu', 'huxi', 'hubei', 'online'];
const labels = new Map([
  ...categories.map((name, i) => [name, categoryKeys[i]]),
  ...campuses.map((name, i) => [name, campusKeys[i]]),
  ['招募中', 'open'], ['已结束', 'closed'], ['已截止', 'expired'], ['已满员', 'full']
]);
export function label(value) {
  return labels.has(value) ? t(labels.get(value)) : value;
}

const dayFormats = Object.fromEntries(['short', 'long', 'month'].map(kind => [
  kind, new Intl.DateTimeFormat(lang, {
    timeZone: 'UTC', month: kind === 'month' ? 'short' : 'numeric',
    day: kind === 'month' ? undefined : 'numeric', year: kind === 'long' ? 'numeric' : undefined
  })
]));
export function formatDate(iso, kind = 'long') {
  return dayFormats[kind].format(new Date(iso + 'T00:00:00Z'));
}

// The existing Worker returns Chinese error messages to all clients.
const apiErrors = new Map([
  ['请填写 1 至 5 项技能，每项最多 16 个字符', 'invalidSkills'],
  ['截止日期请选择今天起一年内的有效日期', 'invalidDate'],
  ['总人数须大于已有人数，最多 30 人', 'invalidSize'],
  ['招募已删除或链接无效', 'missing'],
  ['同时最多发布 10 条招募，请先结束已有招募', 'limit'],
  ['请检查管理权限、队伍总人数和已通过人数', 'denied'],
  ['队伍已满、已结束或无法申请自己的队伍', 'unavailable'],
  ['申请不存在或已撤回', 'missingRequest'],
  ['队伍招募已结束、已满员或申请已处理，请刷新查看', 'conflict'],
  ['请在原浏览器操作或导入管理码', 'unauthorized'],
  ['操作频繁，请稍后再试', 'slow'], ['内容过长', 'tooLong']
]);
export function apiError(message, status) {
  if (dataset.locale === 'zh' && message) return message;
  return t(apiErrors.get(message) ?? (status === 400 ? 'invalid' : 'failed'));
}
