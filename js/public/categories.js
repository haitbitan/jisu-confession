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

export function renderCategoryFilterBar(containerEl, categories, activeCategoryId, onSelect) {
  if (!containerEl) return;
  clearElement(containerEl);

  const buttons = [];

  const allBtn = createTextElement('button', 'category-tab', 'All');
  allBtn.type = 'button';
  allBtn.setAttribute('aria-pressed', activeCategoryId === '' ? 'true' : 'false');
  if (activeCategoryId === '') allBtn.classList.add('is-active');
  allBtn.addEventListener('click', () => onSelect(''));
  buttons.push(allBtn);

  for (const cat of categories) {
    const btn = createTextElement('button', `category-tab ${getCategoryThemeClass(cat)}`, cat.name);
    btn.type = 'button';
    const isActive = activeCategoryId === cat.id;
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    if (isActive) btn.classList.add('is-active');
    btn.addEventListener('click', () => onSelect(cat.id));
    buttons.push(btn);
  }

  const rowCount = Math.min(3, buttons.length);
  const baseCount = Math.floor(buttons.length / rowCount);
  const remainder = buttons.length % rowCount;
  let offset = 0;

  for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
    const countForRow = baseCount + (rowIndex < remainder ? 1 : 0);
    const rowEl = createTextElement('div', 'category-bar-row');

    for (let i = 0; i < countForRow; i += 1) {
      rowEl.appendChild(buttons[offset + i]);
    }

    offset += countForRow;
    containerEl.appendChild(rowEl);
  }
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
