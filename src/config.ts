// 站点身份与链接工具。名称、简介、署名均取自 Neon 文档：
// - neon.docx《Neon：用智能体重新打理我的文件、工作与生活》
// - neon_ui.md《Neon Design System v1.0 · 日光霓虹》

export const SITE = {
  name: 'Neon 手记',
  tagline: '智能体就是那道电流',
  description:
    'Neon 是关于用智能体重新打理文件、工作与生活的个人系统。这里记录它的搭建、用法与背后的判断：让机器去扛属于机器的繁琐，把人还给人自己。',
  author: 'theo',
  authorUrl: 'https://github.com/jeekeagle',
  repo: 'https://github.com/jeekeagle/neon-blog',
  footer: '让机器去扛属于机器的繁琐，把人还给人自己。',
  startYear: 2026,
};

// 去掉结尾斜杠后的 base：根路径为 ''，GitHub Pages 为 '/neon-blog'
export const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** 给站内路径补上部署 base，例如 u('/posts/neon/') */
export function u(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${BASE}${p}` || '/';
}
