import { raw } from 'hast-util-raw';

// 文章 HTML 后处理（在 rehype 阶段、Shiki 之后运行）：
// 1. 先把 Markdown 内的原始 HTML（内联 SVG / <figure>）解析成节点
// 2. 清洗 SVG：去脚本、去事件属性、去外链引用，内部 id 加前缀防冲突
// 3. 给 SVG 打上响应式 class；宽高比 ≥ 1.8 的配图标为「宽图」，允许破栏
// 4. 只有 ✵ 的段落标成 ornament；外链补 target/rel；表格套横向滚动容器

const DROP_TAGS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'canvas',
  'audio',
  'video',
  'noscript',
]);

const REF_ATTRS = new Set([
  'href',
  'xlinkHref',
  'fill',
  'stroke',
  'clipPath',
  'mask',
  'filter',
  'markerStart',
  'markerMid',
  'markerEnd',
  'style',
]);

const isElement = (node) => !!node && node.type === 'element';

function classesOf(el) {
  const c = el.properties?.className;
  if (Array.isArray(c)) return c.map(String);
  if (typeof c === 'string') return c.split(/\s+/).filter(Boolean);
  return [];
}

function addClass(el, ...names) {
  const set = new Set(classesOf(el));
  for (const n of names) if (n) set.add(n);
  el.properties = el.properties || {};
  el.properties.className = [...set];
}

function removeClass(el, name) {
  el.properties = el.properties || {};
  el.properties.className = classesOf(el).filter((c) => c !== name);
}

function ratioOf(el) {
  const vb = el.properties?.viewBox;
  if (typeof vb === 'string') {
    const p = vb.trim().split(/[\s,]+/).map(Number);
    if (p.length === 4 && p[2] > 0 && p[3] > 0) return p[2] / p[3];
  }
  const w = parseFloat(el.properties?.width);
  const h = parseFloat(el.properties?.height);
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) return w / h;
  return null;
}

function collect(node, tag, acc = []) {
  if (!Array.isArray(node.children)) return acc;
  for (const child of node.children) {
    if (isElement(child) && child.tagName.toLowerCase() === tag) acc.push(child);
    collect(child, tag, acc);
  }
  return acc;
}

function sanitizeSvg(svg, prefix) {
  const ids = new Set();

  // 第一遍：删除危险属性与高危节点，收集 id
  const walk = (node) => {
    if (!isElement(node)) return;
    const props = node.properties || {};
    for (const key of Object.keys(props)) {
      const lk = key.toLowerCase();
      if (lk.startsWith('on')) {
        delete props[key];
        continue;
      }
      if (lk === 'src') {
        delete props[key];
        continue;
      }
      if (lk === 'href' || lk === 'xlinkhref') {
        if (!String(props[key]).startsWith('#')) delete props[key];
      }
    }
    if (typeof props.id === 'string' && props.id) ids.add(props.id);
    if (node.tagName.toLowerCase() === 'style' && Array.isArray(node.children)) {
      for (const t of node.children) {
        if (t.type === 'text') {
          t.value = t.value
            .replace(/@import[^;]*;?/gi, '')
            .replace(/url\(\s*['"]?https?:[^)]*\)/gi, 'none')
            .replace(/javascript:/gi, '');
        }
      }
    }
    if (Array.isArray(node.children)) {
      node.children = node.children.filter(
        (child) => !(isElement(child) && DROP_TAGS.has(child.tagName.toLowerCase())),
      );
      node.children.forEach(walk);
    }
  };
  walk(svg);

  // 第二遍：内部 id 加前缀，同步改写 #引用
  if (ids.size > 0) {
    const re = /#([A-Za-z_][\w:.-]*)/g;
    const remap = (val) =>
      String(val).replace(re, (m, name) => (ids.has(name) ? `#${prefix}${name}` : m));
    const walkRefs = (node) => {
      if (!isElement(node)) return;
      const props = node.properties || {};
      for (const [key, val] of Object.entries(props)) {
        if (key === 'id' && typeof val === 'string' && ids.has(val)) {
          props[key] = prefix + val;
          continue;
        }
        if (typeof val === 'string' && val.includes('#') && REF_ATTRS.has(key)) {
          props[key] = remap(val);
        }
      }
      (node.children || []).forEach(walkRefs);
    };
    walkRefs(svg);
  }

  const ratio = ratioOf(svg);
  addClass(svg, 'article-svg');
  if (ratio != null && ratio >= 1.8) addClass(svg, 'article-svg--wide');
  return ratio;
}

export default function rehypeArticle() {
  return (inputTree) => {
    // 把 remark 阶段留下的 raw HTML（内联 svg / figure）解析成真正的节点。
    // 注意：hast-util-raw 不改原树，而是返回一棵新树，必须用返回值继续处理并在最后交还。
    const tree = raw(inputTree);

    let seq = 0;
    const ratios = new WeakMap();

    const cleanTree = (node) => {
      if (!Array.isArray(node.children)) return;
      node.children = node.children.filter(
        (child) => !(isElement(child) && DROP_TAGS.has(child.tagName.toLowerCase())),
      );
      for (const child of node.children) {
        if (!isElement(child)) continue;
        if (child.tagName.toLowerCase() === 'svg') {
          seq += 1;
          ratios.set(child, sanitizeSvg(child, `svg${seq}-`));
        }
        cleanTree(child);
      }
    };
    cleanTree(tree);

    const transform = (node) => {
      if (!Array.isArray(node.children)) return;
      const out = [];
      for (const child of node.children) {
        if (!isElement(child)) {
          out.push(child);
          continue;
        }
        const tag = child.tagName.toLowerCase();

        if (tag === 'p') {
          const meaningful = (child.children || []).filter(
            (c) => !(c.type === 'text' && !c.value.trim()),
          );
          // <p><svg/></p> → 直接把 svg 提到块级，避免段落包裹
          if (
            meaningful.length === 1 &&
            isElement(meaningful[0]) &&
            meaningful[0].tagName.toLowerCase() === 'svg'
          ) {
            const svg = meaningful[0];
            const r = ratios.get(svg);
            if (r != null && r >= 1.8) addClass(svg, 'article-svg--wide');
            transform(svg);
            out.push(svg);
            continue;
          }
          // 只有 ✵ 的段落 → 居中装饰分隔
          if (
            meaningful.length === 1 &&
            meaningful[0].type === 'text' &&
            meaningful[0].value.trim() === '✵'
          ) {
            addClass(child, 'ornament');
            child.properties = { ...(child.properties || {}), 'aria-hidden': 'true' };
          }
        }

        if (tag === 'figure') {
          addClass(child, 'fig');
          const svgs = collect(child, 'svg');
          let wide = false;
          for (const s of svgs) {
            const r = ratios.get(s);
            if (r != null && r >= 1.8) wide = true;
            removeClass(s, 'article-svg--wide');
          }
          if (wide) addClass(child, 'fig--wide');
        }

        if (tag === 'svg') {
          const r = ratios.get(child);
          if (r != null && r >= 1.8) addClass(child, 'article-svg--wide');
        }

        if (tag === 'a') {
          const href = child.properties?.href;
          if (typeof href === 'string' && /^https?:\/\//i.test(href)) {
            child.properties.target = '_blank';
            child.properties.rel = ['noopener', 'noreferrer'];
          }
        }

        transform(child);
        out.push(child);
      }
      node.children = out;
    };
    transform(tree);

    const wrapTables = (node) => {
      if (!Array.isArray(node.children)) return;
      node.children = node.children.map((child) => {
        if (!isElement(child)) return child;
        wrapTables(child);
        if (child.tagName.toLowerCase() === 'table') {
          return {
            type: 'element',
            tagName: 'div',
            properties: { className: ['table-wrap'] },
            children: [child],
          };
        }
        return child;
      });
    };
    wrapTables(tree);
    return tree;
  };
}
