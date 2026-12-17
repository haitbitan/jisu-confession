import {
  REACTION_DEFINITIONS,
  createEmptyReactionCounts,
  fetchReactionCounts,
  removeReaction,
  submitReaction,
} from '../services/reaction-service.js';
import { getLocalReactionChoice } from '../utils/visitor.js';
import { getCategoryThemeClass, getCategoryThemeKey } from '../utils/category-theme.js';
import { buildShareSvg, openShareCardModal } from '../utils/share-card.js';
import {
  clearElement,
  createTextElement,
  formatConfessionId,
  formatDisplayDate,
  showToast,
} from '../utils/validation.js';
import { observeNewReveals } from './motion.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function buildReactionSvg(type) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.85');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('reaction-icon');

  const addPath = (d) => {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  };

  const addCircle = (cx, cy, r) => {
    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('cx', String(cx));
    circle.setAttribute('cy', String(cy));
    circle.setAttribute('r', String(r));
    svg.appendChild(circle);
  };

  if (type === 'heart') {
    addPath('M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z');
  } else if (type === 'laugh') {
    addCircle(12, 12, 10);
    addPath('M8 14s1.5 2 4 2 4-2 4-2');
    addPath('M9 9h.01');
    addPath('M15 9h.01');
  } else if (type === 'sad') {
    addCircle(12, 12, 10);
    addPath('M16 16s-1.5-2-4-2-4 2-4 2');
    addPath('M9 9h.01');
    addPath('M15 9h.01');
  } else if (type === 'surprised') {
    addCircle(12, 12, 10);
    addCircle(12, 15, 1.5);
    addPath('M9 9h.01');
    addPath('M15 9h.01');
  } else {
    addPath('M7 11v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3zm0 0 4-6.5A1.5 1.5 0 0 1 13.8 5.2L13 10h5.5a2 2 0 0 1 1.96 2.38l-1.2 6A2 2 0 0 1 17.3 20H7');
  }

  return svg;
}

function buildPermalinkArrowSvg() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('permalink-icon');

  const path1 = document.createElementNS(SVG_NS, 'path');
  path1.setAttribute('d', 'M7 17L17 7');
  svg.appendChild(path1);

  const path2 = document.createElementNS(SVG_NS, 'path');
  path2.setAttribute('d', 'M8 7h9v9');
  svg.appendChild(path2);

  return svg;
}

export function renderFeedSkeletons(containerEl, count = 4) {
  if (!containerEl) return;
  clearElement(containerEl);

  for (let i = 0; i < count; i += 1) {
    const card = createTextElement('div', 'skeleton-card');
    card.setAttribute('aria-hidden', 'true');
    card.appendChild(createTextElement('div', 'skeleton-line skeleton-line--short'));
    card.appendChild(createTextElement('div', 'skeleton-line skeleton-line--long'));
    card.appendChild(createTextElement('div', 'skeleton-line skeleton-line--mid'));
    containerEl.appendChild(card);
  }
}

function createSvgNode(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    node.setAttribute(key, String(value));
  }
  return node;
}

function buildStateGraphicSvg(variant = 'empty') {
  const svg = createSvgNode('svg', {
    viewBox: '0 0 96 80',
    fill: 'none',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  });
  svg.classList.add('state-panel-svg');

  // Soft pale-pink circular backdrop
  svg.appendChild(createSvgNode('circle', { cx: 48, cy: 42, r: 32, fill: '#FCE8EE' }));

  if (variant === 'error') {
    // Cute pharmacy capsule with gentle "uh-oh" expression
    const capsuleGroup = createSvgNode('g', { transform: 'rotate(-8 48 42)' });
    capsuleGroup.appendChild(
      createSvgNode('rect', {
        x: 30,
        y: 17,
        width: 36,
        height: 50,
        rx: 18,
        fill: '#FFFDFD',
        stroke: '#D32F53',
        'stroke-width': 2.2,
      })
    );
    capsuleGroup.appendChild(
      createSvgNode('path', {
        d: 'M31.1 42 H64.9 V49 A16.9 16.9 0 0 1 31.1 49 Z',
        fill: '#FAD2DF',
      })
    );
    capsuleGroup.appendChild(
      createSvgNode('line', {
        x1: 30,
        y1: 42,
        x2: 66,
        y2: 42,
        stroke: '#D32F53',
        'stroke-width': 2,
      })
    );
    capsuleGroup.appendChild(
      createSvgNode('path', {
        d: 'M37 27 A11 11 0 0 1 43 22',
        stroke: '#F8B4C8',
        'stroke-width': 2,
      })
    );
    capsuleGroup.appendChild(createSvgNode('circle', { cx: 41.5, cy: 31.5, r: 2, fill: '#3B1C24' }));
    capsuleGroup.appendChild(createSvgNode('circle', { cx: 54.5, cy: 31.5, r: 2, fill: '#3B1C24' }));
    capsuleGroup.appendChild(
      createSvgNode('ellipse', { cx: 36.8, cy: 35.2, rx: 2.6, ry: 1.5, fill: '#F9A8BF' })
    );
    capsuleGroup.appendChild(
      createSvgNode('ellipse', { cx: 59.2, cy: 35.2, rx: 2.6, ry: 1.5, fill: '#F9A8BF' })
    );
    capsuleGroup.appendChild(
      createSvgNode('path', {
        d: 'M45 36.5 Q48 34.2 51 36.5',
        stroke: '#3B1C24',
        'stroke-width': 1.8,
      })
    );
    svg.appendChild(capsuleGroup);

    // Tiny floating droplet accent
    svg.appendChild(
      createSvgNode('path', {
        d: 'M74 20 C74 20 77.5 24.4 77.5 26.6 A3.5 3.5 0 1 1 70.5 26.6 C70.5 24.4 74 20 74 20 Z',
        fill: '#F4728E',
      })
    );
    return svg;
  }

  // Cute confession note with soft cheeks + mini magnifying lens
  svg.appendChild(
    createSvgNode('rect', {
      x: 24,
      y: 21,
      width: 44,
      height: 39,
      rx: 10,
      fill: '#FFFDFD',
      stroke: '#D32F53',
      'stroke-width': 2.1,
    })
  );
  svg.appendChild(
    createSvgNode('path', {
      d: 'M25.5 28.5 C36 36.5 56 36.5 66.5 28.5',
      stroke: '#F5B8CA',
      'stroke-width': 1.75,
    })
  );
  svg.appendChild(createSvgNode('circle', { cx: 38.5, cy: 41.5, r: 2, fill: '#3B1C24' }));
  svg.appendChild(createSvgNode('circle', { cx: 53.5, cy: 41.5, r: 2, fill: '#3B1C24' }));
  svg.appendChild(createSvgNode('ellipse', { cx: 34, cy: 45.2, rx: 2.8, ry: 1.6, fill: '#F9A8BF' }));
  svg.appendChild(createSvgNode('ellipse', { cx: 58, cy: 45.2, rx: 2.8, ry: 1.6, fill: '#F9A8BF' }));
  svg.appendChild(
    createSvgNode('path', {
      d: 'M43.2 45.5 Q46 47.8 48.8 45.5',
      stroke: '#3B1C24',
      'stroke-width': 1.75,
    })
  );

  // Tiny floating heart on top-left
  svg.appendChild(
    createSvgNode('path', {
      d: 'M20.5 23.5 C20.5 21.6 17.8 21 16.8 22.6 C15.8 21 13.1 21.6 13.1 23.5 C13.1 26 16.8 28.3 16.8 28.3 C16.8 28.3 20.5 26 20.5 23.5 Z',
      fill: '#F4728E',
    })
  );

  // Mini magnifying lens on bottom-right
  svg.appendChild(
    createSvgNode('path', {
      d: 'M71.5 58.5 L78.5 65.5',
      stroke: '#D32F53',
      'stroke-width': 3,
    })
  );
  svg.appendChild(
    createSvgNode('circle', {
      cx: 64.5,
      cy: 51.5,
      r: 9.5,
      fill: '#FFF6F8',
      stroke: '#D32F53',
      'stroke-width': 2.1,
    })
  );
  svg.appendChild(
    createSvgNode('path', {
      d: 'M60.5 48.5 A5 5 0 0 1 65 46',
      stroke: '#F5B8CA',
      'stroke-width': 1.75,
    })
  );

  return svg;
}

export function renderStatePanel(
  containerEl,
  { title, copy, actionLabel, onAction, variant = 'empty' }
) {
  if (!containerEl) return;
  clearElement(containerEl);

  const panel = createTextElement('div', 'state-panel reveal-on-scroll');
  panel.setAttribute('role', 'status');

  const graphicWrap = createTextElement('div', 'state-panel-graphic');
  graphicWrap.setAttribute('aria-hidden', 'true');
  graphicWrap.appendChild(buildStateGraphicSvg(variant));
  panel.appendChild(graphicWrap);

  panel.appendChild(createTextElement('h3', 'state-panel-title', title));
  panel.appendChild(createTextElement('p', 'state-panel-copy', copy));

  if (actionLabel && typeof onAction === 'function') {
    const btn = createTextElement('button', 'btn btn-secondary state-panel-action', actionLabel);
    btn.type = 'button';
    btn.addEventListener('click', onAction);
    panel.appendChild(btn);
  }

  containerEl.appendChild(panel);
  observeNewReveals(containerEl);
}

function getConfessionBodyLengthClass(content) {
  const length = typeof content === 'string' ? content.trim().length : 0;
  if (length <= 120) return 'confession-body--short';
  if (length <= 360) return 'confession-body--medium';
  if (length <= 900) return 'confession-body--long';
  return 'confession-body--xl';
}

function buildCategoryAvatarGlyph(themeKey) {
  const svg = createSvgNode('svg', {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  });
  svg.classList.add('confession-avatar-svg');

  if (themeKey === 'love') {
    svg.appendChild(
      createSvgNode('path', {
        d: 'M20.4 4.6a5.2 5.2 0 0 0-7.4 0L12 5.6l-1-1a5.2 5.2 0 0 0-7.4 7.4l1 1L12 20.4l7.4-7.4 1-1a5.2 5.2 0 0 0 0-7.4Z',
      })
    );
  } else if (themeKey === 'friendship') {
    svg.appendChild(createSvgNode('circle', { cx: 9, cy: 9, r: 3 }));
    svg.appendChild(createSvgNode('path', { d: 'M3.5 19a5.5 5.5 0 0 1 11 0' }));
    svg.appendChild(createSvgNode('path', { d: 'M16 7a2.5 2.5 0 0 1 0 5' }));
    svg.appendChild(createSvgNode('path', { d: 'M18 14.5A4.5 4.5 0 0 1 21 19' }));
  } else if (themeKey === 'college-life') {
    svg.appendChild(createSvgNode('path', { d: 'M2 10l10-5 10 5-10 5-10-5z' }));
    svg.appendChild(createSvgNode('path', { d: 'M6 12v5c3 2 9 2 12 0v-5' }));
  } else if (themeKey === 'funny') {
    svg.appendChild(createSvgNode('circle', { cx: 12, cy: 12, r: 9 }));
    svg.appendChild(createSvgNode('path', { d: 'M8.5 14s1.3 2 3.5 2 3.5-2 3.5-2' }));
    svg.appendChild(createSvgNode('path', { d: 'M9 9.5h.01' }));
    svg.appendChild(createSvgNode('path', { d: 'M15 9.5h.01' }));
  } else if (themeKey === 'secrets') {
    svg.appendChild(createSvgNode('rect', { x: 5, y: 11, width: 14, height: 9, rx: 2.5 }));
    svg.appendChild(createSvgNode('path', { d: 'M8 11V8a4 4 0 0 1 8 0v3' }));
  } else if (themeKey === 'memories') {
    svg.appendChild(
      createSvgNode('path', {
        d: 'M4 8a2 2 0 0 1 2-2h2.2l1.3-2h5l1.3 2H18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8z',
      })
    );
    svg.appendChild(createSvgNode('circle', { cx: 12, cy: 13, r: 3.2 }));
  } else {
    svg.appendChild(
      createSvgNode('path', {
        d: 'M21 11.5a8.4 8.4 0 0 1-.9 3.8A8.5 8.5 0 0 1 12.5 20a8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6A8.4 8.4 0 0 1 12.5 3h.5a8.5 8.5 0 0 1 8 8v.5z',
      })
    );
  }

  return svg;
}

export function buildConfessionCard(confession, initialCounts, { toastRegion, showPermalink = true } = {}) {
  const themeClass = getCategoryThemeClass(confession.categories);
  const themeKey = getCategoryThemeKey(confession.categories);
  const card = createTextElement('article', `confession-card reveal-on-scroll ${themeClass}`);
  card.dataset.confessionId = confession.id;

  const formattedId = formatConfessionId(confession.id);

  // 1. Instagram-Inspired Header (Story-ring avatar + 2-line category/date/id + Open action)
  const header = createTextElement('header', 'confession-card-header');

  const authorBlock = createTextElement('div', 'confession-author-block');
  const avatarRing = createTextElement('div', 'confession-avatar-ring');
  avatarRing.setAttribute('aria-hidden', 'true');
  const avatarInner = createTextElement('div', 'confession-avatar-inner');
  avatarInner.appendChild(buildCategoryAvatarGlyph(themeKey));
  avatarRing.appendChild(avatarInner);
  authorBlock.appendChild(avatarRing);

  const authorMeta = createTextElement('div', 'confession-author-meta');
  const metaLine = createTextElement('div', 'confession-meta-line');
  const categoryName =
    confession.categories && confession.categories.name ? confession.categories.name : 'Uncategorized';
  metaLine.appendChild(createTextElement('span', 'confession-category-label', categoryName));

  const sep = createTextElement('span', 'confession-meta-sep', '·');
  sep.setAttribute('aria-hidden', 'true');
  metaLine.appendChild(sep);

  metaLine.appendChild(createTextElement('time', 'confession-date', formatDisplayDate(confession.created_at)));
  authorMeta.appendChild(metaLine);

  const idSpan = createTextElement('span', 'confession-id', formattedId);
  idSpan.title = confession.id;
  authorMeta.appendChild(idSpan);

  authorBlock.appendChild(authorMeta);
  header.appendChild(authorBlock);

  if (showPermalink) {
    const refWrap = createTextElement('div', 'confession-card-ref');
    const link = createTextElement('a', 'confession-permalink');
    link.href = `/pages/confession.html?id=${encodeURIComponent(confession.id)}`;
    link.setAttribute('aria-label', `Open permalink for confession ${formattedId}`);
    link.appendChild(createTextElement('span', '', 'Open'));
    link.appendChild(buildPermalinkArrowSvg());
    refWrap.appendChild(link);
    header.appendChild(refWrap);
  }

  card.appendChild(header);

  // 2. Full Confession Text Body (scaled by total character length)
  const bodyWrap = createTextElement('div', 'confession-body-wrap');
  const bodyClass = `confession-body ${getConfessionBodyLengthClass(confession.content)}`;
  const body = createTextElement('p', bodyClass, confession.content);
  bodyWrap.appendChild(body);
  card.appendChild(bodyWrap);

  // 3. Card Footer: Segmented Tactile Reactions + Share Card Image Trigger
  const footer = createTextElement('footer', 'confession-card-footer');

  const reactionBar = createTextElement('div', 'reaction-bar');
  reactionBar.setAttribute('role', 'group');
  reactionBar.setAttribute('aria-label', 'Reactions');

  const counts = initialCounts ? { ...initialCounts } : createEmptyReactionCounts();
  let chosenReaction = getLocalReactionChoice(confession.id);
  let submitting = false;
  const buttonEntries = [];

  const syncButtons = () => {
    for (const entry of buttonEntries) {
      const count = counts[entry.type] || 0;
      const isChosen = chosenReaction === entry.type;
      entry.button.classList.toggle('is-reacted', isChosen);
      entry.button.classList.toggle('is-locked', Boolean(chosenReaction));
      entry.button.setAttribute('aria-pressed', isChosen ? 'true' : 'false');
      entry.button.setAttribute(
        'aria-label',
        isChosen ? `Undo ${entry.label} reaction (${count})` : `${entry.label}: ${count}`
      );
      entry.button.title = isChosen ? `Click to undo ${entry.label} reaction` : entry.label;
      entry.button.disabled = submitting || Boolean(chosenReaction && !isChosen);
      entry.countEl.textContent = String(count);
    }
  };

  for (const def of REACTION_DEFINITIONS) {
    const btn = createTextElement('button', 'reaction-btn');
    btn.type = 'button';
    btn.title = def.label;
    btn.appendChild(buildReactionSvg(def.type));
    btn.appendChild(createTextElement('span', 'reaction-label', def.label));
    const countEl = createTextElement('span', 'reaction-count', String(counts[def.type] || 0));
    btn.appendChild(countEl);

    btn.addEventListener('click', async () => {
      if (submitting) return;

      if (chosenReaction === def.type) {
        submitting = true;
        syncButtons();

        try {
          await removeReaction({ confessionId: confession.id });
          chosenReaction = null;
          const refreshed = await fetchReactionCounts([confession.id]);
          if (refreshed[confession.id]) {
            Object.assign(counts, refreshed[confession.id]);
          } else {
            counts[def.type] = Math.max(0, (counts[def.type] || 0) - 1);
          }
          showToast(toastRegion, `Removed "${def.label}" reaction.`, 'info');
        } catch (err) {
          showToast(toastRegion, err.message || 'Unable to undo your reaction right now.', 'error');
        } finally {
          submitting = false;
          syncButtons();
        }
        return;
      }

      if (chosenReaction) return;
      submitting = true;
      syncButtons();

      try {
        const result = await submitReaction({
          confessionId: confession.id,
          reactionType: def.type,
        });

        if (result.ok) {
          chosenReaction = def.type;
          const refreshed = await fetchReactionCounts([confession.id]);
          if (refreshed[confession.id]) {
            Object.assign(counts, refreshed[confession.id]);
          } else {
            counts[def.type] = (counts[def.type] || 0) + 1;
          }
          showToast(toastRegion, `Added "${def.label}" reaction.`, 'success');
        } else if (result.duplicate) {
          chosenReaction = getLocalReactionChoice(confession.id) || def.type;
          showToast(toastRegion, result.message, 'info');
        }
      } catch (err) {
        showToast(toastRegion, err.message || 'Unable to record your reaction right now.', 'error');
      } finally {
        submitting = false;
        syncButtons();
      }
    });

    buttonEntries.push({ type: def.type, label: def.label, button: btn, countEl });
    reactionBar.appendChild(btn);
  }

  syncButtons();
  footer.appendChild(reactionBar);

  const shareBtn = createTextElement('button', 'share-card-btn');
  shareBtn.type = 'button';
  shareBtn.setAttribute('aria-label', `Share confession ${formattedId} as image card`);
  shareBtn.appendChild(buildShareSvg());
  const shareLabelEl = createTextElement('span', '', 'Share');
  shareBtn.appendChild(shareLabelEl);

  let sharing = false;
  shareBtn.addEventListener('click', async () => {
    if (sharing) return;
    sharing = true;
    shareBtn.disabled = true;
    shareLabelEl.textContent = 'Preparing...';
    try {
      await openShareCardModal(confession, { toastRegion });
    } catch (err) {
      showToast(toastRegion, err?.message || 'Unable to generate share image.', 'error');
    } finally {
      sharing = false;
      shareBtn.disabled = false;
      shareLabelEl.textContent = 'Share';
    }
  });

  footer.appendChild(shareBtn);
  card.appendChild(footer);

  return card;
}

export function renderConfessionList(
  containerEl,
  confessions,
  reactionMap,
  { append = false, toastRegion } = {}
) {
  if (!containerEl) return;
  if (!append) {
    clearElement(containerEl);
  }

  confessions.forEach((confession, index) => {
    const counts = reactionMap[confession.id] || createEmptyReactionCounts();
    const card = buildConfessionCard(confession, counts, { toastRegion, showPermalink: true });
    card.style.setProperty('--reveal-delay', `${(index % 6) * 70}ms`);
    containerEl.appendChild(card);
  });

  observeNewReveals(containerEl);
}
