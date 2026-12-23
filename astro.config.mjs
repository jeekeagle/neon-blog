import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkSvgFigures from './src/plugins/remark-svg-figures.mjs';
import rehypeArticle from './src/plugins/rehype-article.mjs';

// 同一份源码要同时挂在两个地方：
// - WorkBuddy 博客、本地预览：根路径 '/'（默认）
// - GitHub Pages 项目页：'/neon-blog'（由 CI 通过 BASE_PATH 注入）
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site: 'https://jeekeagle.github.io',
  base,
  compressHTML: true,
  build: { format: 'directory' },
  markdown: {
    processor: unified({
      smartypants: false,
      remarkPlugins: [remarkSvgFigures],
      rehypePlugins: [rehypeArticle],
    }),
    shikiConfig: {
      theme: 'github-light',
      wrap: false,
    },
  },
});
