import './app/tokens.css';
import './app/globals.css';
import './app/signin.css';
import { renderApp } from './app/app';
import { flushCloudSaves, loadAccountData, setDemoMode, setStorageUser } from './features/habits/habit-storage';
import { isSupabaseConfigured, requireSupabase } from './supabase/client';
import { mountSmoothCursor } from './components/ui/SmoothCursor';
import { mountTooltipLayer } from './components/ui/Tooltip';

const signIn = document.querySelector<HTMLElement>('#signin-screen');
const signInForm = document.querySelector<HTMLFormElement>('#signin-form');
const signInMessage = document.querySelector<HTMLElement>('#signin-message');
const demoDialog = document.querySelector<HTMLElement>('#demo-dialog');
const appRootElement = document.querySelector<HTMLDivElement>('#app');
if (!appRootElement) throw new Error('App root element #app was not found.');
const appRoot: HTMLDivElement = appRootElement;
if (signIn) signIn.style.visibility = 'visible';
const hideSignInTooltip = signIn ? mountTooltipLayer(signIn) : undefined;

const smoothCursor = mountSmoothCursor();
const cursorToggle = document.querySelector<HTMLButtonElement>('#signin-cursor-toggle');
if (cursorToggle) {
  cursorToggle.disabled = !smoothCursor;
  const initiallySmooth = Boolean(smoothCursor?.isEnabled());
  cursorToggle.setAttribute('aria-pressed', String(initiallySmooth));
  cursorToggle.setAttribute('aria-label', initiallySmooth ? 'Use the system cursor' : 'Use the smooth cursor');
  cursorToggle.title = initiallySmooth ? 'Switch to the system cursor' : 'Switch to the smooth cursor';
  cursorToggle.addEventListener('click', () => {
    if (!smoothCursor) return;
    const enabled = smoothCursor.toggle();
    cursorToggle.setAttribute('aria-pressed', String(enabled));
    cursorToggle.setAttribute('aria-label', enabled ? 'Use the system cursor' : 'Use the smooth cursor');
    cursorToggle.title = enabled ? 'Switch to the system cursor' : 'Switch to the smooth cursor';
  });
}

let busy = false;
let creatingAccount = false;

function showMessage(message: string, isError = false): void {
  if (!signInMessage) return;
  signInMessage.textContent = message;
  signInMessage.classList.toggle('is-error', isError);
}

function setBusy(value: boolean): void {
  busy = value;
  const submit = signInForm?.querySelector<HTMLButtonElement>('.signin-submit');
  if (submit) submit.disabled = value;
}

function setCreateAccountMode(creating: boolean): void {
  creatingAccount = creating;
  const heading = document.querySelector<HTMLElement>('#signin-title');
  const description = document.querySelector<HTMLElement>('.signin-description');
  const footerPrompt = document.querySelector<HTMLElement>('#signin-footer-prompt');
  const submit = signInForm?.querySelector<HTMLButtonElement>('.signin-submit');
  const toggle = document.querySelector<HTMLButtonElement>('#create-account');
  const password = document.querySelector<HTMLInputElement>('#signin-password');
  if (toggle) {
    toggle.dataset.mode = creating ? 'create' : 'signin';
    toggle.textContent = creating ? 'Sign in' : 'Create an account';
  }
  if (heading) heading.textContent = creating ? 'Create your space' : 'Welcome back';
  if (description) description.textContent = creating ? 'Start building a routine that feels like you.' : 'Sign in and pick up where your good habits left off.';
  if (footerPrompt) footerPrompt.textContent = creating ? 'Already with Veltrio?' : 'New to Veltrio?';
  if (submit) submit.innerHTML = `${creating ? 'Create account' : 'Sign in'} <svg class="signin-action-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 15 15 5M6 5h9v9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  if (password) password.autocomplete = creating ? 'new-password' : 'current-password';
  showMessage(creating ? 'Your account keeps your habits private and in sync.' : 'Sign in to access your saved routines.');
}

async function openAccount(userId: string, email?: string): Promise<void> {
  setBusy(true);
  try {
    let accountData = await loadAccountData(userId);
    accountData ??= {
      version: 1,
      habits: [],
      logs: {},
      preferences: { name: email?.split('@')[0] || 'Your space', weekStartsMonday: true },
      completionTimes: {},
    };
    setDemoMode(false);
    setStorageUser(userId);
    renderApp(appRoot, accountData, email, userId);
    hideSignInTooltip?.();
    if (demoDialog) demoDialog.hidden = true;
    if (signIn) signIn.hidden = true;
    appRoot.hidden = false;
    appRoot.inert = false;
    appRoot.classList.add('is-entering');
    window.setTimeout(() => appRoot.classList.remove('is-entering'), 520);
  } catch (error) {
    showMessage(error instanceof Error ? error.message : 'Unable to load your account data.', true);
  } finally {
    setBusy(false);
  }
}

function enterDemo(): void {
  setDemoMode(true);
  setStorageUser(null);
  renderApp(appRoot);
  hideSignInTooltip?.();
  if (demoDialog) demoDialog.hidden = true;
  if (signIn) signIn.hidden = true;
  appRoot.hidden = false;
  appRoot.inert = false;
  appRoot.classList.add('is-entering');
  window.setTimeout(() => appRoot.classList.remove('is-entering'), 520);
}

signInForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy || !signInForm.reportValidity()) return;
  if (!isSupabaseConfigured()) {
    showMessage('Authentication setup is incomplete. Add the Supabase URL and publishable key.', true);
    return;
  }
  const email = (document.querySelector<HTMLInputElement>('#signin-email')?.value ?? '').trim();
  const password = document.querySelector<HTMLInputElement>('#signin-password')?.value ?? '';
  setBusy(true);
  showMessage(creatingAccount ? 'Creating your account…' : 'Signing you in…');
  try {
    const client = requireSupabase();
    if (creatingAccount) {
      const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      if (error) throw error;
      if (data.session && data.user) await openAccount(data.user.id, data.user.email ?? email);
      else showMessage('Check your email to confirm your account, then sign in.');
    } else {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (data.user) await openAccount(data.user.id, data.user.email ?? email);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '';
    const normalizedError = errorMessage.toLowerCase();
    if (!creatingAccount && (normalizedError.includes('invalid login credentials') || normalizedError.includes('invalid credentials'))) {
      showMessage('We couldn’t sign you in. If you haven’t created an account yet, choose “Create an account” below. Otherwise, check your email and password.', true);
    } else {
      showMessage(errorMessage || 'Could not authenticate. Please try again.', true);
    }
  } finally {
    setBusy(false);
  }
});

const appDemoButton = document.querySelector<HTMLButtonElement>('#app-demo');
const demoCancelButton = document.querySelector<HTMLButtonElement>('#demo-cancel');
const demoContinueButton = document.querySelector<HTMLButtonElement>('#demo-continue');
appDemoButton?.addEventListener('click', () => {
  if (!demoDialog) return;
  demoDialog.hidden = false;
  demoCancelButton?.focus();
});
const closeDemoDialog = (): void => {
  if (!demoDialog) return;
  demoDialog.hidden = true;
  appDemoButton?.focus();
};
demoCancelButton?.addEventListener('click', closeDemoDialog);
demoDialog?.addEventListener('click', (event) => { if (event.target === demoDialog) closeDemoDialog(); });
demoDialog?.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') { event.preventDefault(); closeDemoDialog(); return; }
  if (event.key !== 'Tab') return;
  event.preventDefault();
  (document.activeElement === demoCancelButton ? demoContinueButton : demoCancelButton)?.focus();
});
demoContinueButton?.addEventListener('click', enterDemo);

document.querySelector<HTMLButtonElement>('#forgot-password')?.addEventListener('click', async () => {
  const email = (document.querySelector<HTMLInputElement>('#signin-email')?.value ?? '').trim();
  if (!email) { showMessage('Enter your email address first so we know where to send the reset link.', true); return; }
  if (!isSupabaseConfigured()) { showMessage('Authentication setup is incomplete.', true); return; }
  setBusy(true);
  try {
    const { error } = await requireSupabase().auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) throw error;
    showMessage('If an account exists for that address, a password reset link is on its way.');
  } catch (error) { showMessage(error instanceof Error ? error.message : 'Could not send the reset link.', true); }
  finally { setBusy(false); }
});

document.querySelector<HTMLButtonElement>('#create-account')?.addEventListener('click', () => setCreateAccountMode(!creatingAccount));
if (new URLSearchParams(window.location.search).has('signup')) setCreateAccountMode(true);

window.addEventListener('veltrio:signout-request', async (event) => {
  const switchAccount = (event as CustomEvent<{ switchAccount?: boolean }>).detail?.switchAccount ?? false;
  try {
    await flushCloudSaves();
    const { error } = await requireSupabase().auth.signOut();
    if (error) throw error;
    setStorageUser(null);
    setDemoMode(false);
    window.dispatchEvent(new Event('veltrio:app-teardown'));
    appRoot.hidden = true;
    appRoot.inert = true;
    appRoot.replaceChildren();
    if (signIn) signIn.hidden = false;
    const emailInput = document.querySelector<HTMLInputElement>('#signin-email');
    const passwordInput = document.querySelector<HTMLInputElement>('#signin-password');
    if (switchAccount && emailInput) emailInput.value = '';
    if (passwordInput) passwordInput.value = '';
    showMessage(switchAccount ? 'Sign in with another account.' : 'You have signed out.');
    emailInput?.focus();
  } catch (error) {
    window.dispatchEvent(new CustomEvent('veltrio:notice', {
      detail: { title: 'Could not sign out', message: error instanceof Error ? error.message : 'Please try signing out again.' },
    }));
  }
});

if (isSupabaseConfigured()) {
  requireSupabase().auth.getSession().then(({ data, error }) => {
    if (error) { showMessage(error.message, true); return; }
    if (data.session?.user) void openAccount(data.session.user.id, data.session.user.email);
  });
}

appRoot.hidden = true;
appRoot.inert = true;
