'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  splitTxt,
  normalizeToc,
  mergeToc,
  extractToc,
  chapterNumber,
  cnToNumber,
  RULES,
} = require('../src');

const fixture = (name) => path.join(__dirname, 'fixtures', name);

test('内置规则集非空且可编译', () => {
  assert.ok(Array.isArray(RULES) && RULES.length >= 10);
});

test('中文数字章节号', () => {
  assert.equal(cnToNumber('一百零四'), 104);
  assert.equal(chapterNumber('第一千零四十一章 归来'), 1041);
  assert.equal(chapterNumber('第⑨章 测试'), 9);
});

test('TXT 分章：按「第X章」切分', () => {
  const chapters = splitTxt(fs.readFileSync(fixture('sample.txt'), 'utf8'));
  assert.equal(chapters.length, 3);
  assert.equal(chapters[0].title, '第一章 初见');
  assert.ok(chapters[0].paragraphs.length >= 1);
});

test('倒序目录自动翻转', () => {
  const list = Array.from({ length: 12 }, (_, i) => ({ title: `第${12 - i}章`, url: `/c/${12 - i}` }));
  const out = normalizeToc(list);
  assert.equal(chapterNumber(out[0].title), 1);
  assert.equal(chapterNumber(out[out.length - 1].title), 12);
});

test('去重 + 排序 + 过滤非章节条目', () => {
  const list = [
    { title: '第3章 C', url: '/c/3' },
    { title: '第1章 A', url: '/c/1' },
    { title: '作者感言', url: '/note' },
    { title: '第1章 A', url: '/c/1?dup=1' },
    { title: '第2章 B', url: '/c/2' },
  ];
  const out = normalizeToc(list);
  assert.deepEqual(out.map((c) => c.title), ['第1章 A', '第2章 B', '第3章 C']);
});

test('mergeToc 合并两份目录并去重', () => {
  const a = [{ title: '第1章', url: '/1' }, { title: '第2章', url: '/2' }];
  const b = [{ title: '第2章', url: '/2' }, { title: '第3章', url: '/3' }];
  assert.equal(mergeToc(a, b).length, 3);
});

test('extractToc：Legado ruleToc（CSS + 相对链接转绝对）', () => {
  const html = fs.readFileSync(fixture('toc.html'), 'utf8');
  const rule = JSON.parse(fs.readFileSync(fixture('rule.json'), 'utf8'));
  const out = extractToc(html, rule, { baseUrl: 'https://example.com/book/1' });
  assert.equal(out.length, 3);
  assert.equal(out[0].title, '第一章 初见');
  assert.equal(out[0].url, 'https://example.com/read/1');
});
