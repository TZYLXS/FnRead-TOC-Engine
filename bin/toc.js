#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { splitTxt, normalizeToc, extractToc } = require('../src');

function usage() {
  console.log(`FnRead TOC Engine CLI

用法:
  fnread-toc split <book.txt> [--with-rule]      TXT 分章，输出 JSON 章节
  fnread-toc normalize <toc.json>                目录清洗（去重/排序/纠正倒序）
  fnread-toc extract <page.html> --rule <rule.json> [--base-url URL]
                                                 用 Legado ruleToc 提取目录

示例:
  fnread-toc split novel.txt
  fnread-toc extract toc.html --rule my-rule.json --base-url https://example.com/
`);
}

function arg(name, def = '') {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}

const cmd = process.argv[2];
const file = process.argv[3];

try {
  if (cmd === 'split') {
    if (!file) throw new Error('缺少 txt 文件');
    const text = fs.readFileSync(file, 'utf8');
    const out = splitTxt(text, { withRule: process.argv.includes('--with-rule') });
    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
  } else if (cmd === 'normalize') {
    if (!file) throw new Error('缺少 toc.json');
    const list = JSON.parse(fs.readFileSync(file, 'utf8'));
    process.stdout.write(JSON.stringify(normalizeToc(Array.isArray(list) ? list : list.chapters || []), null, 2) + '\n');
  } else if (cmd === 'extract') {
    if (!file) throw new Error('缺少 html 文件');
    const ruleFile = arg('--rule');
    if (!ruleFile) throw new Error('缺少 --rule <rule.json>');
    const html = fs.readFileSync(file, 'utf8');
    const rule = JSON.parse(fs.readFileSync(ruleFile, 'utf8'));
    const out = extractToc(html, rule, { baseUrl: arg('--base-url') });
    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
  } else {
    usage();
    process.exit(cmd ? 1 : 0);
  }
} catch (e) {
  console.error('错误：' + (e.message || e));
  process.exit(1);
}
