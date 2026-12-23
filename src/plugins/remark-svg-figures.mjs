import fs from 'node:fs';
import path from 'node:path';

// 把 Markdown 里引用本地 .svg 的图片（![alt](./fig.svg "图注")）
// 换成内联的 <figure>：让 SVG 继承页面字体与配色，并支持 figcaption。
// 后续的清洗、id 前缀与「宽图破栏」由 rehype-article.mjs 统一处理。

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isLocalSvg(url) {
  return (
    typeof url === 'string' &&
    /\.svg(?:[?#].*)?$/i.test(url) &&
    !/^[a-z][a-z0-9+.-]*:/i.test(url) &&
    !url.startsWith('//') &&
    !url.startsWith('/')
  );
}

function aspectFromSvg(svg) {
  const vb = svg.match(
    /viewBox\s*=\s*["']\s*[-\d.eE]+[\s,]+[-\d.eE]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i,
  );
  if (vb) {
    const w = parseFloat(vb[1]);
    const h = parseFloat(vb[2]);
    if (w > 0 && h > 0) return w / h;
  }
  const w = svg.match(/\bwidth\s*=\s*["']\s*([\d.]+)/i);
  const h = svg.match(/\bheight\s*=\s*["']\s*([\d.]+)/i);
  if (w && h) {
    const wn = parseFloat(w[1]);
    const hn = parseFloat(h[1]);
    if (wn > 0 && hn > 0) return wn / hn;
  }
  return null;
}

export default function remarkSvgFigures() {
  return (tree, file) => {
    const filePath = file?.path ? String(file.path) : '';
    const baseDir = filePath ? path.dirname(filePath) : process.cwd();

    const walk = (node) => {
      if (!node || !Array.isArray(node.children)) return;
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];

        if (child.type === 'paragraph') {
          const meaningful = (child.children || []).filter(
            (c) => !(c.type === 'text' && !c.value.trim()),
          );
          if (
            meaningful.length === 1 &&
            meaningful[0].type === 'image' &&
            isLocalSvg(meaningful[0].url)
          ) {
            const img = meaningful[0];
            let abs;
            try {
              abs = path.resolve(baseDir, decodeURIComponent(img.url));
            } catch {
              abs = '';
            }
            if (abs && fs.existsSync(abs)) {
              const raw = fs
                .readFileSync(abs, 'utf8')
                .replace(/<\?xml[^>]*\?>/i, '')
                .replace(/<!DOCTYPE[^>]*>/i, '')
                .trim();
              const ratio = aspectFromSvg(raw);
              const wide = ratio != null && ratio >= 1.8;
              const alt = escapeHtml(img.alt || '');
              const title = img.title ? escapeHtml(img.title) : '';
              const svg = raw.replace(
                /<svg\b/i,
                `<svg${alt ? ` role="img" aria-label="${alt}"` : ''}`,
              );
              const caption = title ? `<figcaption>${title}</figcaption>` : '';
              node.children[i] = {
                type: 'html',
                value: `<figure class="fig${wide ? ' fig--wide' : ''}">${svg}${caption}</figure>`,
              };
              continue;
            }
          }
        }

        walk(child);
      }
    };

    walk(tree);
  };
}
