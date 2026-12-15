import { isSupabaseConfigured } from '../config/supabase.js';
import { signInAdmin } from '../services/admin-service.js';
import { redirectIfAlreadyAdmin } from './admin-guard.js';

async function initAdminLoginPage() {
  const configBannerEl = document.getElementById('admin-config-notice');
  const formEl = document.getElementById('admin-login-form');
  const emailEl = document.getElementById('admin-email');
  const passwordEl = document.getElementById('admin-password');
  const errorEl = document.getElementById('admin-login-error');
  const submitBtnEl = document.getElementById('admin-login-btn');

  const showError = (msg) => {
    if (!errorEl) return;
    errorEl.textContent = msg;
    errorEl.classList.remove('hidden');
  };

  const clearError = () => {
    if (!errorEl) return;
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
  };

  if (!isSupabaseConfigured()) {
    if (configBannerEl) configBannerEl.classList.remove('hidden');
    if (submitBtnEl) submitBtnEl.disabled = true;
    return;
  }

  const params = new URLSearchParams(window.location.search);
  if (params.get('reason') === 'unauthorized') {
    showError('Please sign in with an authorized administrator account to enter the moderation dashboard.');
  }

  const redirected = await redirectIfAlreadyAdmin();
  if (redirected) return;

  if (!formEl) return;

  let submitting = false;
  formEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting) return;
    clearError();

    const email = emailEl ? emailEl.value.trim() : '';
    const password = passwordEl ? passwordEl.value : '';

    if (!email || !password) {
      showError('Please enter both your administrator email and password.');
      return;
    }

    submitting = true;
    if (submitBtnEl) {
      submitBtnEl.disabled = true;
      submitBtnEl.textContent = 'Signing in...';
    }

    try {
      await signInAdmin({ email, password });
      window.location.replace('/admin/');
    } catch (err) {
      showError(err && err.message ? err.message : 'Unable to sign in.');
      submitting = false;
      if (submitBtnEl) {
        submitBtnEl.disabled = false;
        submitBtnEl.textContent = 'Sign In to Dashboard';
      }
    }
  });
}

document.addEventListener('DOMContentLoaded', initAdminLoginPage);
