import { isSupabaseConfigured } from '../config/supabase.js';
import { submitConfession } from '../services/confession-service.js';
import {
  MAX_CONFESSION_LENGTH,
  MIN_CONFESSION_LENGTH,
  showToast,
  validateConfessionInput,
} from '../utils/validation.js';

export function initSubmissionModal({
  modalEl,
  openButtons,
  closeButtons,
  formEl,
  categorySelectEl,
  textareaEl,
  counterEl,
  errorEl,
  submitBtnEl,
  successBannerEl,
  submitAnotherBtnEl,
  toastRegion,
}) {
  if (!modalEl || !formEl) return null;

  let isSubmitting = false;
  let lastFocusedEl = null;

  const updateCounter = () => {
    if (!textareaEl || !counterEl) return;
    const len = textareaEl.value.length;
    counterEl.textContent = `${len.toLocaleString()} / ${MAX_CONFESSION_LENGTH.toLocaleString()}`;
    counterEl.classList.toggle('is-over', len > MAX_CONFESSION_LENGTH);
  };

  const resetFeedback = () => {
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.add('hidden');
    }
    if (successBannerEl) {
      successBannerEl.classList.add('hidden');
    }
    formEl.classList.remove('hidden');
  };

  const openModal = () => {
    lastFocusedEl = document.activeElement;
    resetFeedback();
    updateCounter();
    modalEl.classList.add('is-open');
    modalEl.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (categorySelectEl) {
      categorySelectEl.focus();
    }
  };

  const closeModal = () => {
    modalEl.classList.remove('is-open');
    modalEl.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
  };

  for (const btn of openButtons) {
    if (btn) btn.addEventListener('click', openModal);
  }

  for (const btn of closeButtons) {
    if (btn) btn.addEventListener('click', closeModal);
  }

  modalEl.addEventListener('click', (event) => {
    if (event.target === modalEl) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modalEl.classList.contains('is-open')) {
      closeModal();
    }
  });

  if (textareaEl) {
    textareaEl.addEventListener('input', updateCounter);
  }

  if (submitAnotherBtnEl) {
    submitAnotherBtnEl.addEventListener('click', () => {
      formEl.reset();
      resetFeedback();
      updateCounter();
      if (categorySelectEl) categorySelectEl.focus();
    });
  }

  formEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!isSupabaseConfigured()) {
      if (errorEl) {
        errorEl.textContent =
          'Supabase is not configured yet. Add your Project URL and Publishable Key in js/config/supabase.js before submitting.';
        errorEl.classList.remove('hidden');
      }
      return;
    }

    const content = textareaEl ? textareaEl.value : '';
    const categoryId = categorySelectEl ? categorySelectEl.value : '';

    if (categoryId.startsWith('starter-')) {
      if (errorEl) {
        errorEl.textContent =
          'Database tables or seed categories are not set up in Supabase yet. Run 001_initial_schema.sql, 002_rls_policies.sql, and seed.sql in your Supabase SQL Editor first.';
        errorEl.classList.remove('hidden');
      }
      return;
    }

    const check = validateConfessionInput({ content, categoryId });
    if (!check.valid) {
      if (errorEl) {
        errorEl.textContent = check.message;
        errorEl.classList.remove('hidden');
      }
      return;
    }

    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.add('hidden');
    }

    isSubmitting = true;
    if (submitBtnEl) {
      submitBtnEl.disabled = true;
      submitBtnEl.textContent = 'Submitting...';
    }

    try {
      await submitConfession({ content, categoryId });
      formEl.reset();
      updateCounter();
      formEl.classList.add('hidden');
      if (successBannerEl) {
        successBannerEl.classList.remove('hidden');
      }
      showToast(toastRegion, 'Confession submitted for administrator review.', 'success');
    } catch (err) {
      if (errorEl) {
        errorEl.textContent =
          err && err.message
            ? err.message
            : `Unable to submit confession. Please ensure your message is between ${MIN_CONFESSION_LENGTH} and ${MAX_CONFESSION_LENGTH} characters and try again.`;
        errorEl.classList.remove('hidden');
      }
      showToast(toastRegion, 'Submission failed. Please try again.', 'error');
    } finally {
      isSubmitting = false;
      if (submitBtnEl) {
        submitBtnEl.disabled = false;
        submitBtnEl.textContent = 'Submit Confession';
      }
    }
  });

  updateCounter();

  return { openModal, closeModal };
}
