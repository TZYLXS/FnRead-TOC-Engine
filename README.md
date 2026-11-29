# FnRead-TOC Engine

目录（TOC）解析这块，从 [FnReader](https://github.com/TZYLXS/FnReader) 主程序里拆出来单独放。做两件事：把 TXT 全文按章节切开；或者按 Legado 书源规则，从网页、JSON 里把目录抠出来，顺手清一遍——去重、排序、把倒着的目录翻正。

不连服务、不读数据库，`require` 进来就能用，也带 CLI。

> 这是临时拆出来单独维护的，稳定以后可能并回主仓。

## 能做什么

**TXT 分章**：内置 40 多条规则，`第X章/节/卷/集/部/篇`、序章、楔子、番外、`Chapter N`、带圈编号这些都在，规则来自 Legado 的 `txtTocRule`。切之前先拿全书每一行去试，哪条规则命中最多就用哪条，命中不到 2 次的不用——正文里的数字行容易被误认成标题。

**章节号**：阿拉伯数字、中文数字（`第一千零四十一章`）、带圈数字（`第⑨章`）都能转成整数。转不出来的条目保留原来的相对位置，排在能转的后头。

**倒序目录**：有些站把最新章节放前面，这种会翻回来。翻的条件卡得比较死：六成以上标题能解析出章节号、首章号明显大于末章号、整体严格递减，三条都满足才翻。宁可不动，也不把分卷或本来就乱序的目录改坏。

**清洗与合并**：按 URL 和标题去重，滤掉「作者感言」「更新通知」这类非章节条目，再按章节号稳定排序。`mergeToc` 用来把「最新章节」和「全部目录」两块并成一份。

**Legado ruleToc**：`chapterList` 支持 CSS、XPath、JSONPath；`name` / `url` 认 `@css:选择器@text`、`@css:选择器@属性`、`text`、`@js:` 这些写法；相对链接按 `baseUrl` 补成绝对地址。

**CLI**：`split` / `normalize` / `extract` 三个命令，输出 JSON，方便串到脚本里。

## 安装

```bash
git clone https://github.com/TZYLXS/FnRead-TOC-Engine.git
cd FnRead-TOC-Engine
npm install
```

作为库使用：

```bash
npm install fnread-toc-engine
# 或直接从本仓库 require('./src')
```

要求 Node.js >= 20（cheerio 1.2 的运行环境要求）。

## 快速开始

```js
const { splitTxt, normalizeToc, mergeToc, extractToc } = require('fnread-toc-engine');
const fs = require('node:fs');

// 1) TXT 分章
const chapters = splitTxt(fs.readFileSync('novel.txt', 'utf8'));
console.log(chapters[0]);
// { title: '第一章 初见', paragraphs: [ { k: 'p', t: '这是第一章的正文。' } ] }

// 2) 清洗已有目录（去重/排序/纠正倒序）
const clean = normalizeToc([
  { title: '第3章', url: '/c/3' },
  { title: '第1章', url: '/c/1' },
]);

// 3) 合并「最新章节」与「全部目录」
const merged = mergeToc(chaptersFromLatest, chaptersFromAll);

// 4) 按 Legado ruleToc 从页面提取目录
const rule = {
  chapterList: 'ul#list li',
  name: '@css:span@text',
  url: '@css:a@href',
};
const toc = extractToc(html, rule, { baseUrl: 'https://example.com/book/1' });
```

## CLI

```bash
# TXT 分章（输出章节 JSON）
node bin/toc.js split novel.txt

# 附带命中的规则名与命中行数
node bin/toc.js split novel.txt --with-rule

# 目录清洗
node bin/toc.js normalize toc.json

# 用 ruleToc 从 HTML 提取目录
node bin/toc.js extract page.html --rule rule.json --base-url https://example.com/
```

输出示例：

```json
[
  {
    "title": "第一章 初见",
    "url": "https://example.com/read/1"
  }
]
```

`split` 输出为 `[{ "title": "...", "paragraphs": [{ "k": "p", "t": "..." }] }]`。

## API

| 方法 | 说明 |
| --- | --- |
| `splitTxt(text, opts?)` | TXT 分章，默认做目录清洗；`opts.withRule` 返回命中规则信息 |
| `normalizeToc(chapters, opts?)` | 纠正倒序 + 去重 + 过滤 + 按章节号排序 |
| `mergeToc(chapters, extra)` | 合并两份目录后清洗 |
| `extractToc(html, rule, opts?)` | 按 Legado ruleToc 提取目录，`opts.baseUrl` 用于补全相对链接 |
| `chapterNumber(title)` | 解析章节号（支持中文数字、带圈数字） |
| `cnToNumber(text)` | 中文数字转整数 |
| `isTitleLine(line)` | 判断一行是否像章节标题 |
| `pickRule(lines)` | 对行集合投票，返回命中最多的规则 |
| `RULES` | 内置 TXT 分章规则列表 |

## 规则支持

`extractToc` 兼容 Legado 常用写法：

- `chapterList`：CSS 选择器、XPath（`//`、`/`）、`@json:`/JSONPath（存在节点时按节点处理）
- `name`：`@css:选择器@text`、`@css:选择器@属性`、`text`、`@js:` 等
- `url`：同上，相对地址按 `baseUrl` 转绝对

复杂规则（需要登录态、验证码、浏览器 JS 的页面）不在本引擎范围内。

## 设计说明

1. **规则投票**：不预设某一本章节格式，而是让所有内置规则对全文行做匹配，取命中数最多（且 >= 2）的规则，避免「第1章」这种格式误伤正文里的数字行。
2. **保守纠正**：倒序翻转要求「60% 以上标题能解析出章节号 + 首章号明显大于末章号 + 整体严格递减」，宁可不翻转也不改坏分卷目录。
3. **稳定排序**：解析不出章节号的条目保持原有相对位置，排到已知章节号之后。

## 已知限制

- 只解析目录，不抓取正文、不处理登录/反爬；
- TXT 分章依赖内置规则集，特殊排版可自行扩展 `src/txtrule.js`；
- HTML 规则只覆盖 Legado 常用子集，`@js` 规则在 Node `vm` 沙箱内执行，不保证与 Android WebView 完全一致。

## 来源与许可

代码从 FnReader 主程序（`app/server/src/chapter-order.js`、`txtrule.js`、`rules.js`、`xpath.js`、`jsrules.js`）临时抽出，做了最小化依赖与 API 封装。MIT License，见 [LICENSE](LICENSE)。
