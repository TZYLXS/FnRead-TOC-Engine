'use strict';
// 从 FnReader 主程序抽出的最小工具集（JSONPath）
function jsonPath(data, path) {
  let p = String(path || '').trim();
  if (!p) return data;
  if (p.startsWith('$')) p = p.slice(1);
  const tokens = [];
  const re = /\.\.([\w$]+)|\.(\*)|\.([\w$]+)|\[(\d+|\*|'[^']*'|"[^"]*")\]/g;
  let m;
  while ((m = re.exec(p))) {
    if (m[1]) tokens.push({ deep: true, key: m[1] });
    else if (m[2]) tokens.push({ any: true });
    else if (m[3]) tokens.push({ key: m[3] });
    else {
      let v = m[4];
      if (v === '*') tokens.push({ any: true });
      else if (v.startsWith("'") || v.startsWith('"')) tokens.push({ key: v.slice(1, -1) });
      else tokens.push({ index: Number(v) });
    }
  }
  let cur = [data];
  for (const t of tokens) {
    const next = [];
    for (const item of cur) {
      if (item == null) continue;
      if (t.deep) collectDeep(item, t.key, next);
      else if (t.any) {
        if (Array.isArray(item)) next.push(...item);
        else if (typeof item === 'object') next.push(...Object.values(item));
      } else if (t.index !== undefined) {
        if (Array.isArray(item) && item[t.index] !== undefined) next.push(item[t.index]);
      } else if (t.key !== undefined) {
        if (typeof item === 'object' && item[t.key] !== undefined) next.push(item[t.key]);
      }
    }
    cur = next;
  }
  return cur;
}

function collectDeep(obj, key, out) {
  const stack = [obj];
  while (stack.length) {
    const cur = stack.pop();
    if (cur == null || typeof cur !== 'object') continue;
    if (Array.isArray(cur)) {
      for (let i = cur.length - 1; i >= 0; i--) stack.push(cur[i]);
      continue;
    }
    for (const [k, v] of Object.entries(cur)) {
      if (k === key) out.push(v);
      else if (v && typeof v === 'object') stack.push(v);
    }
  }
}


module.exports = { jsonPath };
