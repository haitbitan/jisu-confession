import { isSupabaseConfigured } from '../config/supabase.js';
import { fetchApprovedConfessionById } from '../services/confession-service.js';
import { createEmptyReactionCounts, fetchReactionCounts } from '../services/reaction-service.js';
import { clearElement, isValidUuid, showToast } from '../utils/validation.js';
import { buildConfessionCard, renderFeedSkeletons, renderStatePanel } from './feed.js';
import { initPageMotion, observeNewReveals } from './motion.js';

function setupMobileNav() {
  const toggleBtn = document.getElementById('mobile-nav-toggle');
  const drawer = document.getElementById('mobile-nav-drawer');
  if (!toggleBtn || !drawer) return;

  toggleBtn.addEventListener('click', () => {
    const isOpen = drawer.classList.toggle('is-open');
    toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      drawer.classList.remove('is-open');
      toggleBtn.setAttribute('aria-expanded', 'false');
    });
  });
}

async function initConfessionDetailPage() {
  initPageMotion();
  setupMobileNav();

  const containerEl = document.getElementById('detail-container');
  const shareBtnEl = document.getElementById('copy-link-btn');
  const toastRegionEl = document.getElementById('toast-region');

  if (shareBtnEl) {
    shareBtnEl.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        showToast(toastRegionEl, 'Confession link copied to clipboard.', 'success');
      } catch {
        showToast(toastRegionEl, 'Copy the URL from your browser address bar to share.', 'info');
      }
    });
  }

  const params = new URLSearchParams(window.location.search);
  const confessionId = params.get('id') || '';

  if (!isSupabaseConfigured()) {
    renderStatePanel(containerEl, {
      title: 'Supabase configuration required',
      copy: 'Configure your Supabase URL and Publishable Key in js/config/supabase.js to view published confessions.',
      actionLabel: 'Back to Feed',
      onAction: () => {
        window.location.href = '/';
      },
    });
    return;
  }

  if (!isValidUuid(confessionId)) {
    renderStatePanel(containerEl, {
      title: 'Confession not found',
      copy: 'This confession link is invalid or unavailable.',
      actionLabel: 'Browse Approved Feed',
      variant: 'error',
      onAction: () => {
        window.location.href = '/';
      },
    });
    return;
  }

  renderFeedSkeletons(containerEl, 1);

  try {
    // Strictly retrieves approved confessions only (also enforced by PostgreSQL RLS).
    const confession = await fetchApprovedConfessionById(confessionId);
    if (!confession) {
      if (shareBtnEl) shareBtnEl.classList.add('hidden');
      renderStatePanel(containerEl, {
        title: 'Confession unavailable',
        copy: 'This confession may still be awaiting moderation review, or it may have been removed.',
        actionLabel: 'Return to Feed',
        variant: 'error',
        onAction: () => {
          window.location.href = '/';
        },
      });
      return;
    }

    const reactionMap = await fetchReactionCounts([confession.id]);
    const counts = reactionMap[confession.id] || createEmptyReactionCounts();

    clearElement(containerEl);
    const card = buildConfessionCard(confession, counts, {
      toastRegion: toastRegionEl,
      showPermalink: false,
    });
    card.classList.add('detail-card');
    containerEl.appendChild(card);
    observeNewReveals(containerEl);

    if (shareBtnEl) shareBtnEl.classList.remove('hidden');
  } catch (err) {
    renderStatePanel(containerEl, {
      title: 'Unable to load confession',
      copy: err && err.message ? err.message : 'A network error occurred while retrieving this confession.',
      actionLabel: 'Retry',
      variant: 'error',
      onAction: () => initConfessionDetailPage(),
    });
  }
}

document.addEventListener('DOMContentLoaded', initConfessionDetailPage);
