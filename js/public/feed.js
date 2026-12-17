import {
  REACTION_DEFINITIONS,
  createEmptyReactionCounts,
  fetchReactionCounts,
  submitReaction,
} from '../services/reaction-service.js';
import { getLocalReactionChoice } from '../utils/visitor.js';
import { getCategoryThemeClass } from '../utils/category-theme.js';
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

export function renderStatePanel(containerEl, { title, copy, actionLabel, onAction }) {
  if (!containerEl) return;
  clearElement(containerEl);

  const panel = createTextElement('div', 'state-panel');
  panel.appendChild(createTextElement('h3', 'state-panel-title', title));
  panel.appendChild(createTextElement('p', 'state-panel-copy', copy));

  if (actionLabel && typeof onAction === 'function') {
    const btn = createTextElement('button', 'btn btn-secondary btn-sm', actionLabel);
    btn.type = 'button';
    btn.addEventListener('click', onAction);
    panel.appendChild(btn);
  }

  containerEl.appendChild(panel);
}

function getConfessionBodyLengthClass(content) {
  const length = typeof content === 'string' ? content.trim().length : 0;
  if (length <= 120) return 'confession-body--short';
  if (length <= 360) return 'confession-body--medium';
  if (length <= 900) return 'confession-body--long';
  return 'confession-body--xl';
}

export function buildConfessionCard(confession, initialCounts, { toastRegion, showPermalink = true } = {}) {
  const themeClass = getCategoryThemeClass(confession.categories);
  const card = createTextElement('article', `confession-card reveal-on-scroll ${themeClass}`);
  card.dataset.confessionId = confession.id;

  const formattedId = formatConfessionId(confession.id);

  // 1. Editorial Card Masthead (Unboxed Category + Date left, Reference ID + Permalink right)
  const header = createTextElement('header', 'confession-card-header');

  const metaLine = createTextElement('div', 'confession-meta-line');
  const categoryName =
    confession.categories && confession.categories.name ? confession.categories.name : 'Uncategorized';
  metaLine.appendChild(createTextElement('span', 'confession-category-label', categoryName));

  const sep = createTextElement('span', 'confession-meta-sep', '·');
  sep.setAttribute('aria-hidden', 'true');
  metaLine.appendChild(sep);

  metaLine.appendChild(createTextElement('time', 'confession-date', formatDisplayDate(confession.created_at)));
  header.appendChild(metaLine);

  const refWrap = createTextElement('div', 'confession-card-ref');
  const idSpan = createTextElement('span', 'confession-id', formattedId);
  idSpan.title = confession.id;
  refWrap.appendChild(idSpan);

  if (showPermalink) {
    const link = createTextElement('a', 'confession-permalink');
    link.href = `/pages/confession.html?id=${encodeURIComponent(confession.id)}`;
    link.setAttribute('aria-label', `Open permalink for confession ${formattedId}`);
    link.appendChild(createTextElement('span', '', 'Open'));
    link.appendChild(buildPermalinkArrowSvg());
    refWrap.appendChild(link);
  }

  header.appendChild(refWrap);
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
      entry.button.setAttribute('aria-label', `${entry.label}: ${count}`);
      entry.button.disabled = Boolean(chosenReaction) || submitting;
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
      if (submitting || chosenReaction) return;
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

  for (const confession of confessions) {
    const counts = reactionMap[confession.id] || createEmptyReactionCounts();
    const card = buildConfessionCard(confession, counts, { toastRegion, showPermalink: true });
    containerEl.appendChild(card);
  }

  observeNewReveals(containerEl);
}
