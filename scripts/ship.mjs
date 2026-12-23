#!/usr/bin/env node
// 一键同步：把 content/ 里的新增或修改提交到 GitHub，推送后由 Actions 部署到 GitHub Pages。
// 用法：npm run ship -- "新文章：标题"
import { execSync } from 'node:child_process';

const message = process.argv.slice(2).join(' ').trim() || 'chore: 更新内容';
const run = (cmd) => execSync(cmd, { stdio: 'inherit' });

try {
  run('git add -A');
  try {
    run(`git commit -m "${message.replace(/"/g, '\\"')}"`);
  } catch {
    console.log('[ship] 工作区没有需要提交的改动，直接推送。');
  }
  run('git push -u origin main');
  console.log('\n[ship] 已推送。GitHub Actions 会自动构建并部署到 GitHub Pages。');
  console.log('[ship] 别忘了：本地 npm run build 后，把 dist/ 同步发布到 WorkBuddy 博客。');
} catch (err) {
  console.error('[ship] 失败：', err.message);
  process.exit(1);
}
