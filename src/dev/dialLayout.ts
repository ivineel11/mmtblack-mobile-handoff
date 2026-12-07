/**
 * The DialKit panel sits top right and the timeline dock spans the bottom. Out of the box
 * the panel runs the full height of the window and covers the dock's right end, where the
 * page-entry clips live. This keeps the panel's bottom edge just above the dock, however
 * tall the dock is dragged (dialkit-layout.css reads --dial-dock-space).
 */
export function keepPanelAboveDock() {
  const root = document.documentElement;
  let dock: HTMLElement | null = null;
  let ro: ResizeObserver | null = null;

  const update = () => {
    const r = dock?.getBoundingClientRect();
    const space = r && r.height > 0 ? Math.round(innerHeight - r.top + 12) : 16;
    root.style.setProperty('--dial-dock-space', `${space}px`);
  };

  const attach = () => {
    const el = document.querySelector<HTMLElement>('.dialkit-root.dialkit-timeline');
    if (!el || el === dock) return;
    dock = el;
    ro?.disconnect();
    ro = new ResizeObserver(update);
    ro.observe(el);
    const inner = el.querySelector<HTMLElement>('.dialkit-timeline-dock');
    if (inner) ro.observe(inner);
    update();
  };

  // The dock mounts after the first render and can be shown or hidden later
  new MutationObserver(() => {
    attach();
    update();
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  addEventListener('resize', update);
  attach();
  update();
}
