// 页面骨架交互：移动端左栏抽屉的开合、遮罩、Esc 关闭、视口变宽后复位。

const body = document.body;
const drawerToggle = document.querySelector<HTMLButtonElement>('[data-drawer-toggle]');
const rail = document.getElementById('rail');
const scrim = document.querySelector<HTMLElement>('[data-drawer-close]');
const railClose = document.querySelector<HTMLButtonElement>('[data-drawer-close-btn]');

function setDrawer(open: boolean) {
  body.classList.toggle('drawer-open', open);
  drawerToggle?.setAttribute('aria-expanded', String(open));
  if (scrim) scrim.hidden = !open;
  if (open) {
    railClose?.focus();
  } else {
    drawerToggle?.focus({ preventScroll: true });
  }
}

drawerToggle?.addEventListener('click', () => {
  setDrawer(!body.classList.contains('drawer-open'));
});

scrim?.addEventListener('click', () => setDrawer(false));
railClose?.addEventListener('click', () => setDrawer(false));

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && body.classList.contains('drawer-open')) setDrawer(false);
});

rail?.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    if (body.classList.contains('drawer-open')) {
      body.classList.remove('drawer-open');
      if (scrim) scrim.hidden = true;
      drawerToggle?.setAttribute('aria-expanded', 'false');
    }
  });
});

const desktop = window.matchMedia('(min-width: 1200px)');
desktop.addEventListener('change', (event) => {
  if (event.matches && body.classList.contains('drawer-open')) {
    body.classList.remove('drawer-open');
    if (scrim) scrim.hidden = true;
    drawerToggle?.setAttribute('aria-expanded', 'false');
  }
});
