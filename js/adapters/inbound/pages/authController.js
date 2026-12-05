import { container } from '../../../main/container.js';

const { sb, workspaceService } = container;

function showMessage(el, text) {
  if (!el) return;
  if (!text) {
    el.textContent = '';
    el.style.display = 'none';
    return;
  }
  el.textContent = text;
  el.style.display = 'block';
}

function setLoading(button, isLoading, loadingText, defaultText) {
  if (!button) return;
  button.disabled = isLoading;
  button.textContent = isLoading ? loadingText : defaultText;
}

async function checkExistingSession() {
  try {
    if (typeof workspaceService?.hasActiveSession === 'function') {
      if (await workspaceService.hasActiveSession()) {
        window.location.replace('dashboard.html');
      }
      return;
    }
    if (sb) {
      const { data } = await sb.auth.getSession();
      if (data?.session) window.location.replace('dashboard.html');
    }
  } catch (err) {
    console.warn('Session check skipped:', err);
  }
}

function initAuthPage() {
  if (window.lucide) window.lucide.createIcons();

  const tabRegister = document.getElementById('tabRegister');
  const tabLogin = document.getElementById('tabLogin');
  const registerForm = document.getElementById('registerForm');
  const loginForm = document.getElementById('loginForm');

  const registerName = document.getElementById('registerName');
  const registerEmail = document.getElementById('registerEmail');
  const registerPassword = document.getElementById('registerPassword');
  const registerConfirmPassword = document.getElementById('registerConfirmPassword');
  const registerError = document.getElementById('registerError');
  const registerSuccess = document.getElementById('registerSuccess');
  const registerButton = document.getElementById('registerButton');

  const loginEmail = document.getElementById('loginEmail');
  const loginPassword = document.getElementById('loginPassword');
  const loginError = document.getElementById('loginError');
  const loginButton = document.getElementById('loginButton');

  function switchTab(mode) {
    const isRegister = mode === 'register';
    tabRegister?.classList.toggle('active', isRegister);
    tabLogin?.classList.toggle('active', !isRegister);
    if (registerForm) registerForm.style.display = isRegister ? 'block' : 'none';
    if (loginForm) loginForm.style.display = isRegister ? 'none' : 'block';
    showMessage(registerError, '');
    showMessage(registerSuccess, '');
    showMessage(loginError, '');
  }

  tabRegister?.addEventListener('click', () => switchTab('register'));
  tabLogin?.addEventListener('click', () => switchTab('login'));

  registerForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMessage(registerError, '');
    showMessage(registerSuccess, '');

    const name = registerName.value.trim();
    const email = registerEmail.value.trim();
    const password = registerPassword.value;
    const confirm = registerConfirmPassword.value;

    if (!name) {
      showMessage(registerError, 'Please enter your display name.');
      return;
    }
    if (password !== confirm) {
      showMessage(registerError, 'Passwords do not match.');
      return;
    }

    setLoading(registerButton, true, 'Creating Account...', 'Create Account');
    try {
      const res =
        typeof workspaceService?.signUp === 'function'
          ? await workspaceService.signUp(name, email, password)
          : await sb.auth.signUp({ email, password, options: { data: { name } } });

      if (res?.error) {
        showMessage(registerError, res.error.message || 'Could not create account.');
        return;
      }

      if (res?.data?.session) {
        window.location.replace('dashboard.html');
        return;
      }

      registerForm.reset();
      showMessage(
        registerSuccess,
        'Account created! Check your email to confirm (if required), then sign in.'
      );
    } catch (err) {
      showMessage(registerError, err.message || 'Registration failed.');
    } finally {
      setLoading(registerButton, false, 'Creating Account...', 'Create Account');
    }
  });

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMessage(loginError, '');

    const email = loginEmail.value.trim();
    const password = loginPassword.value;

    setLoading(loginButton, true, 'Signing In...', 'Enter Workspace');
    try {
      const res =
        typeof workspaceService?.signIn === 'function'
          ? await workspaceService.signIn(email, password)
          : await sb.auth.signInWithPassword({ email, password });

      if (res?.error) {
        showMessage(loginError, res.error.message || 'Invalid email or password.');
        return;
      }

      window.location.replace('dashboard.html');
    } catch (err) {
      showMessage(loginError, err.message || 'Sign in failed.');
    } finally {
      setLoading(loginButton, false, 'Signing In...', 'Enter Workspace');
    }
  });

  checkExistingSession();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAuthPage);
} else {
  initAuthPage();
}