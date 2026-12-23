---
title: 开篇：这个博客是怎么运转的
date: 2026-12-21
summary: 一篇文章从 Markdown 到两个站点，只经过一条流水线：同一份源文件，同时发布到 GitHub Pages 和 WorkBuddy。
tags: [Neon, 博客]
---

这里是「Neon 手记」。名字和主张都来自 Neon 这套个人系统：文件首先写给智能体读，其次才是写给人看；机器扛走繁琐的部分，判断和审美留在人手里。

这个博客本身也在照着这套想法运转——没有后台，没有数据库，也不需要在网页上登录。每篇文章只是一份 Markdown 文件，放进仓库，剩下的交给一条流水线：

<figure class="fig">
<svg viewBox="0 0 960 320" role="img" aria-label="流水线示意：一篇 Markdown 文章提交到 GitHub 仓库后，同时发布到 GitHub Pages 与 WorkBuddy 博客" xmlns="http://www.w3.org/2000/svg" font-family="'LXGW WenKai Screen','LXGW WenKai',serif">
  <rect x="0" y="0" width="960" height="320" rx="24" fill="#F8F9FA"/>
  <rect x="36" y="30" width="196" height="34" rx="17" fill="#D3E3FD"/>
  <text x="134" y="48" font-size="15" fill="#041E49" text-anchor="middle" dominant-baseline="central">一次发布 · 两端同步</text>
  <rect x="36" y="100" width="230" height="118" rx="18" fill="#FFFFFF" stroke="#E3E7ED" stroke-width="1.5"/>
  <text x="60" y="146" font-size="24" font-weight="500" font-family="'LXGW WenKai Medium','LXGW WenKai',serif" fill="#1F1F1F">Markdown 文章</text>
  <text x="60" y="178" font-size="15" fill="#747775">content/posts/*.md</text>
  <text x="60" y="200" font-size="15" fill="#747775">正文可带内联 SVG 配图</text>
  <path d="M276 159 H326" fill="none" stroke="#1A73E8" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M318 151 L328 159 L318 167" fill="none" stroke="#1A73E8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="338" y="90" width="280" height="138" rx="18" fill="#FFFFFF" stroke="#E3E7ED" stroke-width="1.5"/>
  <text x="362" y="136" font-size="24" font-weight="500" font-family="'LXGW WenKai Medium','LXGW WenKai',serif" fill="#1F1F1F">GitHub 仓库 neon-blog</text>
  <text x="362" y="168" font-size="15" fill="#747775">main 分支 · commit → push</text>
  <text x="362" y="190" font-size="15" fill="#747775">每次发布，同步一次提交</text>
  <path d="M620 159 H632" fill="none" stroke="#1A73E8" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M632 80 V159 H632" fill="none" stroke="#1A73E8" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M632 159 V231" fill="none" stroke="#1A73E8" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M632 80 H676" fill="none" stroke="#1A73E8" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M668 72 L678 80 L668 88" fill="none" stroke="#1A73E8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M632 231 H676" fill="none" stroke="#1A73E8" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M668 223 L678 231 L668 239" fill="none" stroke="#1A73E8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="684" y="30" width="240" height="100" rx="18" fill="#FFFFFF" stroke="#E3E7ED" stroke-width="1.5"/>
  <text x="706" y="64" font-size="21" font-weight="500" font-family="'LXGW WenKai Medium','LXGW WenKai',serif" fill="#1F1F1F">GitHub Pages</text>
  <text x="706" y="90" font-size="13.5" fill="#747775">github.io/neon-blog</text>
  <text x="706" y="110" font-size="13.5" fill="#747775">push 后自动构建</text>
  <rect x="684" y="180" width="240" height="108" rx="18" fill="#FFFFFF" stroke="#E3E7ED" stroke-width="1.5"/>
  <text x="706" y="214" font-size="21" font-weight="500" font-family="'LXGW WenKai Medium','LXGW WenKai',serif" fill="#1F1F1F">WorkBuddy 博客</text>
  <text x="706" y="240" font-size="13.5" fill="#747775">同一份 dist · 分享链接</text>
  <text x="706" y="260" font-size="13.5" fill="#747775">发布时保持两端同步</text>
</svg>
<figcaption>图 1 · 一篇文章的旅程：一份源文件，两处同步发布</figcaption>
</figure>

发布之后，这篇文章会出现在首页列表、顶栏搜索和左栏标签里。你可以试着在顶栏搜一个关键词——比如「智能体」，或者点开左栏的「Neon」，按主题往下翻。
