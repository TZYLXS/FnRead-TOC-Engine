'use strict';
/**
 * FnRead TOC Engine 对外 API
 *
 * - splitTxt：TXT 全文 → 章节（内置 Legado txtTocRule 规则集，自动挑命中最多的规则）
 * - normalizeToc：目录清洗（去重 / 排序 / 纠正整站倒序）
 * - extractToc：用 Legado 书源 ruleToc 规则从 HTML/JSON 页面提取目录
 */
const { splitTxtChapters, pickRule, isTitleLine, RULES } = require('./txtrule');
const {
  chapterNumber,
  cnToNumber,
  normalizeCircled,
  fixChapterOrder,
  normalizeChapterList,
} = require('./chapter-order');
const { makeDoc, evalRule, evalString } = require('./rules');

function textOfNode($, node) {
  try {
    return $(node).text().replace(/\s+/g, ' ').trim();
  } catch {
    return '';
  }
}

function absolutize(url, baseUrl) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    return new URL(raw, baseUrl || undefined).toString();
  } catch {
    return raw;
  }
}

/** 用最优 TXT 规则切章；默认只返回章节，不返回内部规则信息 */
function splitTxt(text, opts = {}) {
  const { fallbackTitle = '正文', withRule = false, normalize = true } = opts;
  const result = splitTxtChapters(text, fallbackTitle);
  let chapters = result.chapters;
  if (normalize) chapters = normalizeToc(chapters);
  if (withRule) return { ...result, chapters };
  return chapters;
}

/** 目录清洗：先纠正整站倒序，再去重按章节号稳定排序 */
function normalizeToc(chapters, opts = {}) {
  if (!Array.isArray(chapters)) return [];
  const { fixOrder = true } = opts;
  let list = chapters;
  if (fixOrder) list = fixChapterOrder(list);
  return normalizeChapterList(list);
}

/** 合并两份目录（例如「最新章节」+「全部目录」），自动去重排序 */
function mergeToc(chapters, extra) {
  return normalizeToc([...(chapters || []), ...(extra || [])]);
}

/**
 * 用 Legado ruleToc 从页面提取目录。
 * @param {string} html 页面 HTML
 * @param {object} rule ruleToc，支持 chapterList / name / url
 * @param {{baseUrl?:string, book?:object}} opts
 * @returns {Array<{title:string,url:string}>}
 */
function extractToc(html, rule = {}, opts = {}) {
  const { baseUrl = '', book = {} } = opts;
  if (!html) return [];
  const doc = makeDoc(html);
  const { $ } = doc;
  const ctx = { doc, json: null, baseUrl, source: {}, book };

  let nodes = [];
  try {
    nodes = evalRule(rule.chapterList || 'body', ctx).nodes || [];
  } catch (e) {
    throw new Error('chapterList 规则求值失败：' + (e.message || e));
  }
  const out = [];
  for (const node of nodes) {
    let title = '';
    let url = '';
    const nodeHtml = (() => {
      try {
        return $(node).html() || '';
      } catch {
        return '';
      }
    })();
    const nodeDoc = nodeHtml ? makeDoc(nodeHtml) : null;
    const nctx = nodeDoc ? { doc: nodeDoc, json: null, baseUrl, source: {}, book } : ctx;
    try {
      if (rule.name) title = evalString(rule.name, nctx);
    } catch { /* 规则失败退回节点文本 */ }
    if (!title) title = textOfNode($, node);
    try {
      if (rule.url) url = evalString(rule.url, nctx);
    } catch { /* ignore */ }
    if (!url) {
      try {
        url = $(node).attr('href') || $(node).find('a').first().attr('href') || '';
      } catch { /* ignore */ }
    }
    out.push({ title: String(title || '').trim(), url: absolutize(url, baseUrl) });
  }
  return normalizeToc(out);
}

module.exports = {
  splitTxt,
  normalizeToc,
  mergeToc,
  extractToc,
  chapterNumber,
  cnToNumber,
  normalizeCircled,
  isTitleLine,
  pickRule,
  RULES,
};
