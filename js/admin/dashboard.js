import { SUPABASE_URL } from '../config/supabase.js';
import {
  deleteConfessionPermanently,
  fetchAdminDashboardStats,
  fetchConfessionsByStatus,
  signOutAdmin,
  updateConfessionCategory,
  updateConfessionModerationStatus,
} from '../services/admin-service.js';
import {
  createCategory,
  deleteCategory,
  fetchAllCategoriesAdmin,
  updateCategory,
} from '../services/category-service.js';
import {
  clearElement,
  createTextElement,
  formatConfessionId,
  formatDetailedTimestamp,
  showToast,
  slugifyCategoryName,
  validateCategoryInput,
} from '../utils/validation.js';
import { requireAdminSession } from './admin-guard.js';

const adminState = {
  user: null,
  activeView: 'overview',
  stats: {
    totalConfessions: 0,
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    totalReactions: 0,
  },
  categories: [],
  pendingItems: [],
  approvedItems: [],
  rejectedItems: [],
  busyIds: new Set(),
};

function setupConfirmModal() {
  const modalEl = document.getElementById('confirm-modal');
  const titleEl = document.getElementById('confirm-modal-title');
  const messageEl = document.getElementById('confirm-modal-message');
  const cancelBtn = document.getElementById('confirm-cancel-btn');
  const closeBtn = document.getElementById('confirm-close-btn');
  const proceedBtn = document.getElementById('confirm-proceed-btn');

  let activeResolver = null;

  const close = (confirmed) => {
    if (!modalEl) return;
    modalEl.classList.remove('is-open');
    modalEl.setAttribute('aria-hidden', 'true');
    if (activeResolver) {
      const resolve = activeResolver;
      activeResolver = null;
      resolve(confirmed);
    }
  };

  if (cancelBtn) cancelBtn.addEventListener('click', () => close(false));
  if (closeBtn) closeBtn.addEventListener('click', () => close(false));
  if (modalEl) {
    modalEl.addEventListener('click', (event) => {
      if (event.target === modalEl) close(false);
    });
  }
  if (proceedBtn) {
    proceedBtn.addEventListener('click', () => close(true));
  }

  return function askConfirmation({ title, message, confirmLabel = 'Confirm', danger = false }) {
    if (!modalEl || !titleEl || !messageEl || !proceedBtn) {
      return Promise.resolve(false);
    }

    titleEl.textContent = title;
    messageEl.textContent = message;
    proceedBtn.textContent = confirmLabel;
    proceedBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';

    modalEl.classList.add('is-open');
    modalEl.setAttribute('aria-hidden', 'false');
    proceedBtn.focus();

    return new Promise((resolve) => {
      activeResolver = resolve;
    });
  };
}

function renderStatusBadge(status) {
  const labelMap = {
    approved: 'Approved',
    pending: 'Pending Review',
    rejected: 'Rejected',
  };
  const badge = createTextElement('span', `status-badge status-badge--${status}`, labelMap[status] || status);
  return badge;
}

function buildModerationCard(item, mode, { categories, onModerate, onChangeCategory, onDelete }) {
  const card = createTextElement('article', 'moderation-card');
  card.dataset.confessionId = item.id;

  const topRow = createTextElement('div', 'moderation-card-top');
  const meta = createTextElement('div', 'moderation-card-meta');

  const idSpan = createTextElement('span', 'confession-id', formatConfessionId(item.id));
  idSpan.title = item.id;
  meta.appendChild(idSpan);

  const sep1 = createTextElement('span', '', '·');
  sep1.setAttribute('aria-hidden', 'true');
  meta.appendChild(sep1);

  const catName = item.categories && item.categories.name ? item.categories.name : 'Uncategorized';
  meta.appendChild(createTextElement('span', 'confession-category-label', catName));

  const sep2 = createTextElement('span', '', '·');
  sep2.setAttribute('aria-hidden', 'true');
  meta.appendChild(sep2);

  meta.appendChild(createTextElement('span', 'tabular-nums', `Submitted ${formatDetailedTimestamp(item.created_at)}`));

  if (item.reviewed_at) {
    const sep3 = createTextElement('span', '', '·');
    sep3.setAttribute('aria-hidden', 'true');
    meta.appendChild(sep3);
    meta.appendChild(
      createTextElement('span', 'tabular-nums', `Reviewed ${formatDetailedTimestamp(item.reviewed_at)}`)
    );
  }

  topRow.appendChild(meta);
  topRow.appendChild(renderStatusBadge(item.status));
  card.appendChild(topRow);

  const body = createTextElement('p', 'moderation-card-text', item.content);
  card.appendChild(body);

  const actionsBar = createTextElement('div', 'moderation-card-actions');
  const btnGroup = createTextElement('div', 'moderation-btn-group');
  const isBusy = adminState.busyIds.has(item.id);

  if (mode === 'pending') {
    const acceptBtn = createTextElement('button', 'btn btn-primary btn-sm', 'Accept');
    acceptBtn.type = 'button';
    acceptBtn.disabled = isBusy;
    acceptBtn.addEventListener('click', () => onModerate(item, 'approved'));
    btnGroup.appendChild(acceptBtn);

    const rejectBtn = createTextElement('button', 'btn btn-secondary btn-sm', 'Reject');
    rejectBtn.type = 'button';
    rejectBtn.disabled = isBusy;
    rejectBtn.addEventListener('click', () => onModerate(item, 'rejected'));
    btnGroup.appendChild(rejectBtn);
  } else if (mode === 'approved') {
    const rejectBtn = createTextElement('button', 'btn btn-secondary btn-sm', 'Reject & Unpublish');
    rejectBtn.type = 'button';
    rejectBtn.disabled = isBusy;
    rejectBtn.addEventListener('click', () => onModerate(item, 'rejected'));
    btnGroup.appendChild(rejectBtn);
  } else if (mode === 'rejected') {
    const reconsiderBtn = createTextElement('button', 'btn btn-primary btn-sm', 'Approve Confession');
    reconsiderBtn.type = 'button';
    reconsiderBtn.disabled = isBusy;
    reconsiderBtn.addEventListener('click', () => onModerate(item, 'approved'));
    btnGroup.appendChild(reconsiderBtn);
  }

  const deleteBtn = createTextElement('button', 'btn btn-danger btn-sm', 'Delete');
  deleteBtn.type = 'button';
  deleteBtn.disabled = isBusy;
  deleteBtn.addEventListener('click', () => onDelete(item));
  btnGroup.appendChild(deleteBtn);

  actionsBar.appendChild(btnGroup);

  if (mode === 'approved' && Array.isArray(categories) && categories.length > 0) {
    const catWrap = createTextElement('div', 'moderation-category-editor');
    const select = createTextElement('select', 'form-select');
    select.setAttribute('aria-label', `Change category for ${formatConfessionId(item.id)}`);

    for (const cat of categories) {
      const opt = createTextElement('option', '', cat.name);
      opt.value = cat.id;
      if (cat.id === item.category_id) opt.selected = true;
      select.appendChild(opt);
    }

    const saveCatBtn = createTextElement('button', 'btn btn-secondary btn-sm', 'Update Category');
    saveCatBtn.type = 'button';
    saveCatBtn.disabled = isBusy;
    saveCatBtn.addEventListener('click', () => {
      if (select.value && select.value !== item.category_id) {
        onChangeCategory(item, select.value);
      }
    });

    catWrap.appendChild(select);
    catWrap.appendChild(saveCatBtn);
    actionsBar.appendChild(catWrap);
  }

  card.appendChild(actionsBar);
  return card;
}

async function initAdminDashboard() {
  const askConfirmation = setupConfirmModal();
  const toastRegionEl = document.getElementById('toast-region');
  const mainEl = document.getElementById('admin-main-content');
  const configPanelEl = document.getElementById('admin-config-panel');

  const guardResult = await requireAdminSession();
  if (!guardResult.configured) {
    if (configPanelEl) configPanelEl.classList.remove('hidden');
    if (mainEl) mainEl.classList.add('hidden');
    return;
  }
  if (!guardResult.user) return;

  adminState.user = guardResult.user;

  const emailEl = document.getElementById('admin-account-email');
  if (emailEl) emailEl.textContent = adminState.user.email || adminState.user.id;

  const pageTitleEl = document.getElementById('admin-page-title');
  const sidebarEl = document.getElementById('admin-sidebar');
  const sidebarBackdropEl = document.getElementById('admin-sidebar-backdrop');
  const sidebarToggleBtn = document.getElementById('admin-sidebar-toggle');
  const refreshBtn = document.getElementById('admin-refresh-btn');
  const logoutBtn = document.getElementById('admin-logout-btn');

  const closeMobileSidebar = () => {
    if (sidebarEl) sidebarEl.classList.remove('is-open');
    if (sidebarBackdropEl) sidebarBackdropEl.classList.remove('is-open');
  };

  if (sidebarToggleBtn) {
    sidebarToggleBtn.addEventListener('click', () => {
      if (sidebarEl) sidebarEl.classList.toggle('is-open');
      if (sidebarBackdropEl) sidebarBackdropEl.classList.toggle('is-open');
    });
  }

  if (sidebarBackdropEl) {
    sidebarBackdropEl.addEventListener('click', closeMobileSidebar);
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      logoutBtn.disabled = true;
      await signOutAdmin();
      window.location.replace('/admin/login.html');
    });
  }

  const navButtons = Array.from(document.querySelectorAll('[data-admin-view]'));
  const viewPanels = Array.from(document.querySelectorAll('[data-view-panel]'));

  const viewTitles = {
    overview: 'Overview',
    pending: 'Pending Submissions',
    published: 'Published Submissions',
    rejected: 'Rejected Submissions',
    categories: 'Category Management',
    settings: 'Settings & Security',
  };

  function setActiveView(viewName) {
    adminState.activeView = viewName;
    if (pageTitleEl) pageTitleEl.textContent = viewTitles[viewName] || 'Dashboard';

    for (const btn of navButtons) {
      const isCurrent = btn.dataset.adminView === viewName;
      btn.classList.toggle('is-active', isCurrent);
      btn.setAttribute('aria-current', isCurrent ? 'page' : 'false');
    }

    for (const panel of viewPanels) {
      panel.classList.toggle('hidden', panel.dataset.viewPanel !== viewName);
    }

    closeMobileSidebar();
  }

  for (const btn of navButtons) {
    btn.addEventListener('click', () => setActiveView(btn.dataset.adminView));
  }

  function renderStats() {
    const s = adminState.stats;
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };

    setText('stat-total-confessions', s.totalConfessions);
    setText('stat-pending-confessions', s.pendingCount);
    setText('stat-approved-confessions', s.approvedCount);
    setText('stat-rejected-confessions', s.rejectedCount);
    setText('stat-total-reactions', s.totalReactions);

    setText('nav-count-pending', s.pendingCount);
    setText('nav-count-published', s.approvedCount);
    setText('nav-count-rejected', s.rejectedCount);
  }

  async function handleModerationAction(item, nextStatus) {
    if (adminState.busyIds.has(item.id)) return;

    const isApprove = nextStatus === 'approved';
    const confirmed = await askConfirmation({
      title: isApprove ? 'Approve Confession' : 'Reject Confession',
      message: isApprove
        ? `Publish confession ${formatConfessionId(item.id)} to the public feed?`
        : `Reject confession ${formatConfessionId(item.id)} and keep it hidden from public visitors?`,
      confirmLabel: isApprove ? 'Approve & Publish' : 'Reject Confession',
      danger: !isApprove,
    });

    if (!confirmed) return;

    adminState.busyIds.add(item.id);
    renderAllLists();

    try {
      await updateConfessionModerationStatus(item.id, nextStatus);
      showToast(
        toastRegionEl,
        isApprove
          ? `Confession ${formatConfessionId(item.id)} approved and published.`
          : `Confession ${formatConfessionId(item.id)} moved to rejected.`,
        'success'
      );
      await loadAllDashboardData();
    } catch (err) {
      showToast(toastRegionEl, err.message || 'Moderation update failed.', 'error');
    } finally {
      adminState.busyIds.delete(item.id);
      renderAllLists();
    }
  }

  async function handleChangeCategory(item, newCategoryId) {
    if (adminState.busyIds.has(item.id)) return;
    adminState.busyIds.add(item.id);
    renderAllLists();

    try {
      await updateConfessionCategory(item.id, newCategoryId);
      showToast(toastRegionEl, `Updated category for ${formatConfessionId(item.id)}.`, 'success');
      await loadAllDashboardData();
    } catch (err) {
      showToast(toastRegionEl, err.message || 'Unable to update category.', 'error');
    } finally {
      adminState.busyIds.delete(item.id);
      renderAllLists();
    }
  }

  async function handleDeleteConfession(item) {
    if (adminState.busyIds.has(item.id)) return;

    const confirmed = await askConfirmation({
      title: 'Permanently Delete Confession',
      message: `Delete ${formatConfessionId(item.id)} permanently? This also removes all associated reactions and cannot be undone.`,
      confirmLabel: 'Delete Permanently',
      danger: true,
    });

    if (!confirmed) return;

    adminState.busyIds.add(item.id);
    renderAllLists();

    try {
      await deleteConfessionPermanently(item.id);
      showToast(toastRegionEl, `Deleted confession ${formatConfessionId(item.id)}.`, 'success');
      await loadAllDashboardData();
    } catch (err) {
      showToast(toastRegionEl, err.message || 'Permanent deletion failed.', 'error');
    } finally {
      adminState.busyIds.delete(item.id);
      renderAllLists();
    }
  }

  function renderQueueInto(containerId, items, mode, emptyTitle, emptyCopy) {
    const container = document.getElementById(containerId);
    if (!container) return;
    clearElement(container);

    if (!items || items.length === 0) {
      const panel = createTextElement('div', 'state-panel');
      panel.appendChild(createTextElement('h3', 'state-panel-title', emptyTitle));
      panel.appendChild(createTextElement('p', 'state-panel-copy', emptyCopy));
      container.appendChild(panel);
      return;
    }

    for (const item of items) {
      const card = buildModerationCard(item, mode, {
        categories: adminState.categories,
        onModerate: handleModerationAction,
        onChangeCategory: handleChangeCategory,
        onDelete: handleDeleteConfession,
      });
      container.appendChild(card);
    }
  }

  function renderCategoriesTable() {
    const tbody = document.getElementById('admin-categories-tbody');
    if (!tbody) return;
    clearElement(tbody);

    if (adminState.categories.length === 0) {
      const tr = document.createElement('tr');
      const td = createTextElement('td', '', 'No categories configured yet.');
      td.colSpan = 5;
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    for (const cat of adminState.categories) {
      const tr = document.createElement('tr');

      const nameTd = createTextElement('td', '', cat.name);
      const slugTd = createTextElement('td', 'mono-text', cat.slug);
      const sortTd = createTextElement('td', 'mono-text', String(cat.sort_order));

      const statusTd = document.createElement('td');
      statusTd.appendChild(
        createTextElement(
          'span',
          `status-badge ${cat.is_active ? 'status-badge--approved' : 'status-badge--rejected'}`,
          cat.is_active ? 'Active' : 'Inactive'
        )
      );

      const actionTd = document.createElement('td');
      const group = createTextElement('div', 'moderation-btn-group');

      const toggleBtn = createTextElement(
        'button',
        'btn btn-secondary btn-sm',
        cat.is_active ? 'Deactivate' : 'Activate'
      );
      toggleBtn.type = 'button';
      toggleBtn.addEventListener('click', async () => {
        toggleBtn.disabled = true;
        try {
          await updateCategory(cat.id, { is_active: !cat.is_active });
          showToast(
            toastRegionEl,
            `${cat.name} ${cat.is_active ? 'deactivated' : 'activated'}.`,
            'success'
          );
          await loadAllDashboardData();
        } catch (err) {
          showToast(toastRegionEl, err.message || 'Unable to update category.', 'error');
        } finally {
          toggleBtn.disabled = false;
        }
      });

      const delBtn = createTextElement('button', 'btn btn-danger btn-sm', 'Delete');
      delBtn.type = 'button';
      delBtn.addEventListener('click', async () => {
        const confirmed = await askConfirmation({
          title: 'Delete Category',
          message: `Attempt to delete "${cat.name}"? Categories with existing confessions are protected by the database.`,
          confirmLabel: 'Delete Category',
          danger: true,
        });
        if (!confirmed) return;

        delBtn.disabled = true;
        try {
          await deleteCategory(cat.id);
          showToast(toastRegionEl, `Deleted category "${cat.name}".`, 'success');
          await loadAllDashboardData();
        } catch (err) {
          showToast(toastRegionEl, err.message || 'Cannot delete category.', 'error');
        } finally {
          delBtn.disabled = false;
        }
      });

      group.appendChild(toggleBtn);
      group.appendChild(delBtn);
      actionTd.appendChild(group);

      tr.appendChild(nameTd);
      tr.appendChild(slugTd);
      tr.appendChild(sortTd);
      tr.appendChild(statusTd);
      tr.appendChild(actionTd);
      tbody.appendChild(tr);
    }
  }

  function renderSettingsPanel() {
    const emailEl2 = document.getElementById('settings-admin-email');
    const uidEl = document.getElementById('settings-admin-uid');
    const urlEl = document.getElementById('settings-supabase-url');
    if (emailEl2) emailEl2.textContent = adminState.user.email || '—';
    if (uidEl) uidEl.textContent = adminState.user.id || '—';
    if (urlEl) urlEl.textContent = SUPABASE_URL;
  }

  function renderAllLists() {
    renderStats();
    renderQueueInto(
      'overview-pending-list',
      adminState.pendingItems.slice(0, 3),
      'pending',
      'Pending queue is clear',
      'New anonymous submissions awaiting review will appear here.'
    );
    renderQueueInto(
      'pending-queue-list',
      adminState.pendingItems,
      'pending',
      'No pending confessions',
      'Every submitted confession has already been reviewed.'
    );
    renderQueueInto(
      'published-list',
      adminState.approvedItems,
      'approved',
      'No published confessions',
      'Approved confessions visible on the public website will appear here.'
    );
    renderQueueInto(
      'rejected-list',
      adminState.rejectedItems,
      'rejected',
      'No rejected confessions',
      'Rejected submissions are archived here for reconsideration or permanent deletion.'
    );
    renderCategoriesTable();
    renderSettingsPanel();
  }

  async function loadAllDashboardData() {
    try {
      const [stats, categories, pendingItems, approvedItems, rejectedItems] = await Promise.all([
        fetchAdminDashboardStats(),
        fetchAllCategoriesAdmin(),
        fetchConfessionsByStatus('pending'),
        fetchConfessionsByStatus('approved'),
        fetchConfessionsByStatus('rejected'),
      ]);

      adminState.stats = stats;
      adminState.categories = categories;
      adminState.pendingItems = pendingItems;
      adminState.approvedItems = approvedItems;
      adminState.rejectedItems = rejectedItems;
      renderAllLists();
    } catch (err) {
      showToast(toastRegionEl, err.message || 'Unable to load dashboard data.', 'error');
    }
  }

  // Category creation form
  const catForm = document.getElementById('category-create-form');
  const catNameInput = document.getElementById('new-category-name');
  const catSlugInput = document.getElementById('new-category-slug');
  const catSortInput = document.getElementById('new-category-sort');
  const catSubmitBtn = document.getElementById('new-category-submit');

  if (catNameInput && catSlugInput) {
    catNameInput.addEventListener('input', () => {
      if (!catSlugInput.dataset.manualEdit) {
        catSlugInput.value = slugifyCategoryName(catNameInput.value);
      }
    });
    catSlugInput.addEventListener('input', () => {
      catSlugInput.dataset.manualEdit = catSlugInput.value.trim() ? 'true' : '';
    });
  }

  if (catForm) {
    let creatingCat = false;
    catForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (creatingCat) return;

      const check = validateCategoryInput({
        name: catNameInput ? catNameInput.value : '',
        slug: catSlugInput ? catSlugInput.value : '',
        sortOrder: catSortInput ? catSortInput.value : '0',
      });

      if (!check.valid) {
        showToast(toastRegionEl, check.message, 'error');
        return;
      }

      creatingCat = true;
      if (catSubmitBtn) catSubmitBtn.disabled = true;

      try {
        await createCategory({
          name: check.name,
          slug: check.slug,
          sortOrder: check.sortOrder,
          isActive: true,
        });
        catForm.reset();
        if (catSlugInput) catSlugInput.dataset.manualEdit = '';
        showToast(toastRegionEl, `Category "${check.name}" created.`, 'success');
        await loadAllDashboardData();
      } catch (err) {
        showToast(toastRegionEl, err.message || 'Unable to create category.', 'error');
      } finally {
        creatingCat = false;
        if (catSubmitBtn) catSubmitBtn.disabled = false;
      }
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      refreshBtn.disabled = true;
      await loadAllDashboardData();
      refreshBtn.disabled = false;
      showToast(toastRegionEl, 'Dashboard synchronized with Supabase.', 'info');
    });
  }

  setActiveView('overview');
  await loadAllDashboardData();
}

document.addEventListener('DOMContentLoaded', initAdminDashboard);
