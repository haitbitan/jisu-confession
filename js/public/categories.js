import { fetchActiveCategories } from '../services/category-service.js';
import { getCategoryThemeClass } from '../utils/category-theme.js';
import { clearElement, createTextElement } from '../utils/validation.js';

export const STARTER_CATEGORIES = [
  { id: 'starter-love', name: 'Love', slug: 'love', sort_order: 1 },
  { id: 'starter-friendship', name: 'Friendship', slug: 'friendship', sort_order: 2 },
  { id: 'starter-college-life', name: 'College Life', slug: 'college-life', sort_order: 3 },
  { id: 'starter-funny', name: 'Funny', slug: 'funny', sort_order: 4 },
  { id: 'starter-secrets', name: 'Secrets', slug: 'secrets', sort_order: 5 },
  { id: 'starter-memories', name: 'Memories', slug: 'memories', sort_order: 6 },
  { id: 'starter-confessions', name: 'Confessions', slug: 'confessions', sort_order: 7 },
  { id: 'starter-others', name: 'Others', slug: 'others', sort_order: 8 },
];

export async function loadActiveCategories() {
  return fetchActiveCategories();
}

function buildCategoryButton(label, themeClass, isActive, onClick) {
  const btn = createTextElement('button', `category-tab ${themeClass}`.trim());
  btn.type = 'button';
  btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  if (isActive) btn.classList.add('is-active');

  const ring = createTextElement('span', 'category-tab-ring');
  ring.setAttribute('aria-hidden', 'true');
  ring.appendChild(createTextElement('span', 'category-tab-dot'));
  btn.appendChild(ring);

  btn.appendChild(createTextElement('span', 'category-tab-label', label));
  btn.addEventListener('click', onClick);
  return btn;
}

export function renderCategoryFilterBar(containerEl, categories, activeCategoryId, onSelect) {
  if (!containerEl) return;
  clearElement(containerEl);

  const rowEl = createTextElement('div', 'category-bar-row');

  rowEl.appendChild(
    buildCategoryButton('All', '', activeCategoryId === '', () => onSelect(''))
  );

  for (const cat of categories) {
    rowEl.appendChild(
      buildCategoryButton(
        cat.name,
        getCategoryThemeClass(cat),
        activeCategoryId === cat.id,
        () => onSelect(cat.id)
      )
    );
  }

  containerEl.appendChild(rowEl);
}

export function populateCategorySelect(selectEl, categories, selectedId = '') {
  if (!selectEl) return;
  clearElement(selectEl);

  if (!Array.isArray(categories) || categories.length === 0) {
    const emptyOption = createTextElement('option', '', 'No active categories available');
    emptyOption.value = '';
    selectEl.appendChild(emptyOption);
    return;
  }

  const placeholder = createTextElement('option', '', 'Select a category');
  placeholder.value = '';
  selectEl.appendChild(placeholder);

  for (const cat of categories) {
    const option = createTextElement('option', '', cat.name);
    option.value = cat.id;
    if (selectedId && selectedId === cat.id) {
      option.selected = true;
    }
    selectEl.appendChild(option);
  }
}
