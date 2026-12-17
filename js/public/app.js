import { isSupabaseConfigured } from '../config/supabase.js';
import { DEFAULT_PAGE_SIZE, fetchApprovedConfessions } from '../services/confession-service.js';
import { fetchReactionCounts } from '../services/reaction-service.js';
import {
  STARTER_CATEGORIES,
  loadActiveCategories,
  populateCategorySelect,
  renderCategoryFilterBar,
} from './categories.js';
import { renderConfessionList, renderFeedSkeletons, renderStatePanel } from './feed.js';
import { initSubmissionModal } from './submit.js';
import { initPageMotion, observeNewReveals } from './motion.js';

const state = {
  categories: [],
  activeCategoryId: '',
  searchQuery: '',
  page: 1,
  totalCount: 0,
  loadedCount: 0,
  hasMore: false,
  loading: false,
};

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

async function initHomePage() {
  initPageMotion();
  setupMobileNav();

  const configNoticeEl = document.getElementById('config-notice');
  const categoryBarEl = document.getElementById('category-filter-bar');
  const searchInputEl = document.getElementById('feed-search-input');
  const searchClearEl = document.getElementById('feed-search-clear');
  const bottomSearchBtnEl = document.getElementById('bottom-search-btn');
  const feedContainerEl = document.getElementById('confession-feed');
  const loadMoreWrapEl = document.getElementById('pagination-bar');
  const loadMoreBtnEl = document.getElementById('load-more-btn');
  const toastRegionEl = document.getElementById('toast-region');

  const modalController = initSubmissionModal({
    modalEl: document.getElementById('submission-modal'),
    openButtons: [
      document.getElementById('header-submit-btn'),
      document.getElementById('hero-submit-btn'),
      document.getElementById('mobile-submit-btn'),
      document.getElementById('bottom-submit-btn'),
    ],
    closeButtons: [
      document.getElementById('modal-close-btn'),
      document.getElementById('modal-cancel-btn'),
    ],
    formEl: document.getElementById('confession-form'),
    categorySelectEl: document.getElementById('confession-category'),
    textareaEl: document.getElementById('confession-content'),
    counterEl: document.getElementById('confession-char-counter'),
    errorEl: document.getElementById('confession-form-error'),
    submitBtnEl: document.getElementById('confession-submit-btn'),
    successBannerEl: document.getElementById('submission-success-panel'),
    submitAnotherBtnEl: document.getElementById('submit-another-btn'),
    toastRegion: toastRegionEl,
  });

  if (bottomSearchBtnEl && searchInputEl) {
    bottomSearchBtnEl.addEventListener('click', () => {
      searchInputEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => {
        searchInputEl.focus({ preventScroll: true });
      }, 180);
    });
  }

  if (window.location.hash === '#submit' && modalController) {
    modalController.openModal();
  }

  let searchTimer = null;

  const resetFilters = () => {
    if (searchTimer) {
      window.clearTimeout(searchTimer);
      searchTimer = null;
    }
    state.activeCategoryId = '';
    state.searchQuery = '';
    state.page = 1;
    state.totalCount = 0;
    state.loadedCount = 0;
    state.hasMore = false;

    if (searchInputEl) {
      searchInputEl.value = '';
    }
    if (searchClearEl) {
      searchClearEl.classList.add('hidden');
    }

    renderCategoryFilterBar(
      categoryBarEl,
      state.categories,
      state.activeCategoryId,
      handleCategorySelect
    );
    loadFeed({ append: false });
  };

  const loadFeed = async ({ append = false } = {}) => {
    if (state.loading) return;

    if (!isSupabaseConfigured()) {
      if (configNoticeEl) configNoticeEl.classList.remove('hidden');
      renderStatePanel(feedContainerEl, {
        title: 'Connect your Supabase project to load confessions',
        copy: 'Add your Supabase Project URL and Publishable Key in js/config/supabase.js and apply the SQL migrations in supabase/migrations/ to activate live confessions.',
      });
      if (loadMoreWrapEl) loadMoreWrapEl.classList.add('hidden');
      return;
    }

    state.loading = true;
    if (!append) {
      state.page = 1;
      state.loadedCount = 0;
      renderFeedSkeletons(feedContainerEl, 4);
      if (loadMoreWrapEl) loadMoreWrapEl.classList.add('hidden');
    } else if (loadMoreBtnEl) {
      loadMoreBtnEl.disabled = true;
      loadMoreBtnEl.textContent = 'Loading...';
    }

    try {
      const result = await fetchApprovedConfessions({
        page: state.page,
        pageSize: DEFAULT_PAGE_SIZE,
        categoryId: state.activeCategoryId,
        searchQuery: state.searchQuery,
      });

      const ids = result.items.map((item) => item.id);
      const reactionMap = await fetchReactionCounts(ids);

      state.totalCount = result.totalCount;
      state.hasMore = result.hasMore;
      state.loadedCount = append ? state.loadedCount + result.items.length : result.items.length;

      if (!append && result.items.length === 0) {
        const hasFilters = Boolean(state.activeCategoryId || state.searchQuery.trim());
        renderStatePanel(feedContainerEl, {
          title: hasFilters ? 'No matching confessions found' : 'No published confessions yet',
          copy: hasFilters
            ? 'Try clearing your search terms or selecting a different category.'
            : 'Approved campus stories will appear here once reviewed by an administrator.',
          actionLabel: hasFilters ? 'Reset Filters' : 'Submit First Confession',
          variant: hasFilters ? 'search' : 'empty',
          onAction: () => {
            if (hasFilters) {
              resetFilters();
            } else if (modalController) {
              modalController.openModal();
            }
          },
        });
      } else {
        renderConfessionList(feedContainerEl, result.items, reactionMap, {
          append,
          toastRegion: toastRegionEl,
        });
      }

      if (loadMoreWrapEl && loadMoreBtnEl) {
        loadMoreWrapEl.classList.toggle('hidden', !state.hasMore);
        loadMoreBtnEl.disabled = false;
        loadMoreBtnEl.textContent = 'Load More Confessions';
      }
    } catch (err) {
      const msg = err && err.message ? err.message : 'A network or database error occurred. Please try again.';
      const missingTable = msg.includes('schema cache') || msg.includes('does not exist') || (err && err.code === 'PGRST205');
      if (missingTable && configNoticeEl) {
        configNoticeEl.textContent =
          'Your Supabase project is connected, but database tables were not found. Run supabase/migrations/001_initial_schema.sql, 002_rls_policies.sql, and supabase/seed.sql in your Supabase SQL Editor.';
        configNoticeEl.classList.remove('hidden');
      }
      if (!append) {
        renderStatePanel(feedContainerEl, {
          title: missingTable ? 'Supabase SQL migrations required' : 'Unable to load confessions',
          copy: missingTable
            ? 'Open your Supabase Dashboard SQL Editor and run 001_initial_schema.sql, 002_rls_policies.sql, and seed.sql from the supabase/ folder.'
            : msg,
          actionLabel: 'Retry',
          variant: 'error',
          onAction: () => loadFeed({ append: false }),
        });
      }
    } finally {
      state.loading = false;
      if (loadMoreBtnEl) {
        loadMoreBtnEl.disabled = false;
        loadMoreBtnEl.textContent = 'Load More Confessions';
      }
    }
  };

  function handleCategorySelect(categoryId) {
    state.activeCategoryId = categoryId;
    renderCategoryFilterBar(categoryBarEl, state.categories, state.activeCategoryId, handleCategorySelect);
    loadFeed({ append: false });
  }

  if (searchInputEl) {
    searchInputEl.addEventListener('input', () => {
      const val = searchInputEl.value;
      if (searchClearEl) {
        searchClearEl.classList.toggle('hidden', val.trim().length === 0);
      }
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        state.searchQuery = val.trim();
        loadFeed({ append: false });
      }, 300);
    });
  }

  if (searchClearEl && searchInputEl) {
    searchClearEl.addEventListener('click', () => {
      searchInputEl.value = '';
      searchClearEl.classList.add('hidden');
      state.searchQuery = '';
      loadFeed({ append: false });
      searchInputEl.focus();
    });
  }

  if (loadMoreBtnEl) {
    loadMoreBtnEl.addEventListener('click', () => {
      if (!state.hasMore || state.loading) return;
      state.page += 1;
      loadFeed({ append: true });
    });
  }

  const categorySelectEl = document.getElementById('confession-category');

  if (isSupabaseConfigured()) {
    try {
      const liveCategories = await loadActiveCategories();
      if (liveCategories.length > 0) {
        state.categories = liveCategories;
      } else {
        state.categories = STARTER_CATEGORIES;
        if (configNoticeEl) {
          configNoticeEl.textContent =
            'No active categories exist in Supabase yet. Run supabase/seed.sql in your Supabase SQL Editor or add categories from the Admin Dashboard.';
          configNoticeEl.classList.remove('hidden');
        }
      }
    } catch {
      state.categories = STARTER_CATEGORIES;
      if (configNoticeEl) {
        configNoticeEl.textContent =
          'Your Supabase project is connected, but database tables were not found. Run supabase/migrations/001_initial_schema.sql, 002_rls_policies.sql, and supabase/seed.sql in your Supabase SQL Editor.';
        configNoticeEl.classList.remove('hidden');
      }
    }
  } else {
    state.categories = STARTER_CATEGORIES;
  }

  renderCategoryFilterBar(categoryBarEl, state.categories, state.activeCategoryId, handleCategorySelect);
  populateCategorySelect(categorySelectEl, state.categories);

  await loadFeed({ append: false });
}

document.addEventListener('DOMContentLoaded', initHomePage);
