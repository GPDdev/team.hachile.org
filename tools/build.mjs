import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const locales = [
  ['zh', 'zh-CN', '简体中文'], ['fz', 'zh-Hant', '繁體中文'], ['en', 'en', 'English'],
  ['ja', 'ja', '日本語'], ['ko', 'ko', '한국어'], ['de', 'de', 'Deutsch'],
  ['fr', 'fr', 'Français'], ['it', 'it', 'Italiano']
].map(([locale, lang, name]) => ({ locale, lang, name, path: locale === 'zh' ? '/' : `/${locale}/` }));
const template = readFileSync(new URL('index.template.html', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const docs = new URL('../docs/', import.meta.url);
const host = 'https://team.hachile.org';
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const alternates = [...locales, { lang: 'x-default', path: '/' }].map(({lang, path}) =>
  `<link rel="alternate" hreflang="${lang}" href="${host}${path}">`).join('\n  ');

for (const { locale, lang, name, path } of locales) {
  const strings = JSON.parse(readFileSync(new URL(`locales/${locale}.json`, docs)));
  const links = locales.map(item => {
    const selected = item.locale === locale ? ' aria-current="page"' : '';
    return `<a href="${item.path}" lang="${item.lang}" hreflang="${item.lang}"${selected}>${item.name}</a>`;
  }).join('');
  const values = { noticeTitle: {"zh": "使用条款与隐私说明", "fz": "使用條款與隱私說明", "en": "Terms and privacy", "ja": "利用規約とプライバシー", "ko": "이용약관 및 개인정보 처리 안내", "de": "Nutzungsbedingungen und Datenschutz", "fr": "Conditions et confidentialité", "it": "Condizioni e privacy"}[locale], locale, lang, languageName: name, path, url: host + path, alternates, links,
    headline: escape(strings.headline).replace(/\[([^\]]+)\]/, '<span>$1</span>') };
  const output = template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key] ?? escape(strings[key]));
  const dest = new URL('.' + path, docs);
  if (process.argv.includes('--check')) {
    if (readFileSync(new URL('index.html', dest), 'utf8').replaceAll('\r\n', '\n') !== output) {
      throw new Error(`${path} is out of date. Run npm run build.`);
    }
  } else {
    mkdirSync(dest, { recursive: true });
    writeFileSync(new URL('index.html', dest), output);
  }
}
