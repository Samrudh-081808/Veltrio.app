import './app/tokens.css';
import './app/globals.css';
import './app/signin.css';
import { renderApp } from './app/app';
import { clearLocalAppData, flushCloudSaves, loadAccountData, setDemoMode, setStorageUser } from './features/habits/habit-storage';
import type { HabitAppData } from './features/habits/habit-storage';
import { createAccountAvatarUrl, isSupabaseConfigured, removeAccountAvatar, requireSupabase } from './supabase/client';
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
let signingIn = false;

function showMessage(message: string, isError = false): void {
  if (!signInMessage) return;
  signInMessage.textContent = message;
  signInMessage.classList.toggle('is-error', isError);
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === 'object') {
    const value = error as { message?: unknown; details?: unknown; hint?: unknown; code?: unknown };
    const message = typeof value.message === 'string' ? value.message : '';
    const details = typeof value.details === 'string' ? value.details : '';
    const hint = typeof value.hint === 'string' ? value.hint : '';
    const code = typeof value.code === 'string' ? ` (${value.code})` : '';
    const combined = [message, details, hint].filter(Boolean).join(' — ');
    if (combined) return `${combined}${code}`;
  }
  return fallback;
}

function setBusy(value: boolean): void {
  busy = value;
  const submit = signInForm?.querySelector<HTMLButtonElement>('.signin-submit');
  if (submit) submit.disabled = value;
}

function setSignInMode(value: boolean, updatePath = true): void {
  signingIn = value;
  const authPath = value ? '/login' : '/signup';
  if (updatePath && window.location.pathname !== authPath) history.replaceState(null, '', authPath);
  const heading = document.querySelector<HTMLElement>('#signin-title');
  const description = document.querySelector<HTMLElement>('.signin-description');
  const nameLabel = document.querySelector<HTMLLabelElement>('#signin-name-label');
  const nameWrap = document.querySelector<HTMLElement>('#signin-name-wrap');
  const nameInput = document.querySelector<HTMLInputElement>('#signin-name');
  const usernameLabel = document.querySelector<HTMLLabelElement>('#signin-username-label');
  const usernameInput = document.querySelector<HTMLInputElement>('#signin-username');
  const secretLabel = document.querySelector<HTMLLabelElement>('#signin-secret-label');
  const secretInput = document.querySelector<HTMLInputElement>('#signin-secret');
  const secretToggle = document.querySelector<HTMLButtonElement>('#signin-secret-toggle');
  const securityNote = document.querySelector<HTMLElement>('.signin-security-note');
  const consentWrap = document.querySelector<HTMLElement>('#signin-consent-wrap');
  const consentInput = document.querySelector<HTMLInputElement>('#signin-consent');
  const submit = signInForm?.querySelector<HTMLButtonElement>('.signin-submit[type="submit"]');
  const prompt = document.querySelector<HTMLElement>('#signin-mode-prompt');
  const toggle = document.querySelector<HTMLButtonElement>('#signin-mode-toggle');
  if (heading) heading.textContent = value ? 'Welcome back' : 'Create your space';
  if (description) description.textContent = value ? 'Enter your username and secret word to open your space.' : 'Choose a name, unique username, and private secret word.';
  if (nameLabel) nameLabel.hidden = value;
  if (nameWrap) nameWrap.hidden = value;
  // The name is only needed when creating a space; keep both elements out of
  // the sign-in layout even when stylesheet rules override the native hidden display.
  nameLabel?.style.setProperty('display', value ? 'none' : 'block');
  nameWrap?.style.setProperty('display', value ? 'none' : 'flex');
  if (nameInput) nameInput.required = !value;
  if (usernameLabel) usernameLabel.textContent = value ? 'Your username' : 'Unique username';
  if (usernameInput) {
    usernameInput.autocomplete = 'username';
    usernameInput.minLength = 8;
  }
  if (secretLabel) secretLabel.textContent = value ? 'Secret word' : 'Create a secret word';
  if (secretInput) {
    secretInput.type = 'password';
    secretInput.autocomplete = value ? 'current-password' : 'new-password';
    secretInput.placeholder = value ? 'Enter your secret word' : 'Create a private secret word';
  }
  if (secretToggle) { secretToggle.setAttribute('aria-pressed', 'false'); secretToggle.setAttribute('aria-label', 'Show secret word'); }
  if (securityNote) securityNote.hidden = false;
  if (consentWrap) consentWrap.style.display = value ? 'none' : 'flex';
  if (consentInput) consentInput.required = !value;
  if (submit) submit.innerHTML = `${value ? 'Sign in' : 'Create my space'} <svg class="signin-action-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 15 15 5M6 5h9v9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  if (prompt) prompt.textContent = value ? 'New to Veltrio?' : 'Already have a space?';
  if (toggle) {
    toggle.textContent = value ? 'Create a space' : 'Sign in with username';
    // Keep mode switching available even when this browser has a saved
    // anonymous session so users can create a different space.
    toggle.hidden = false;
  }
  showMessage('');
}

setSignInMode(window.location.pathname === '/login', false);

document.querySelector<HTMLButtonElement>('#signin-secret-toggle')?.addEventListener('click', (event) => {
  const input = document.querySelector<HTMLInputElement>('#signin-secret');
  const button = event.currentTarget as HTMLButtonElement;
  if (!input) return;
  const visible = input.type === 'password';
  input.type = visible ? 'text' : 'password';
  button.setAttribute('aria-pressed', String(visible));
  button.setAttribute('aria-label', visible ? 'Hide secret word' : 'Show secret word');
});

const secretWordInput = document.querySelector<HTMLInputElement>('#signin-secret');
const secretWordHint = document.querySelector<HTMLElement>('#signin-secret-hint');
secretWordInput?.addEventListener('input', () => {
  if (!secretWordInput || !secretWordHint) return;
  const length = [...secretWordInput.value].length;
  const tooLong = new TextEncoder().encode(secretWordInput.value).length > 72;
  const invalid = length > 0 && (length < 6 || tooLong);
  secretWordHint.textContent = tooLong
    ? 'Too long. Use up to 72 characters.'
    : invalid
      ? `${6 - length} more character${6 - length === 1 ? '' : 's'} needed.`
      : length >= 6
        ? 'Secret phrase acceptable.'
        : 'Use at least 6 characters.';
  secretWordHint.classList.toggle('is-error', invalid);
  secretWordHint.classList.toggle('is-valid', length >= 6 && !tooLong);
});

async function openAccount(userId: string, accountLabel?: string, initialData?: HabitAppData, profileDisplayName?: string): Promise<void> {
  setBusy(true);
  try {
    let accountData = initialData ?? await loadAccountData(userId);
    const storedDisplayName = profileDisplayName?.trim();
    const usernameFallback = accountLabel?.replace(/^@/, '').trim();
    if (accountData && storedDisplayName
      && (!accountData.preferences.name.trim() || accountData.preferences.name.trim() === usernameFallback || accountData.preferences.name === 'Your space')) {
      accountData.preferences.name = storedDisplayName;
    }
    accountData ??= {
      version: 1,
      habits: [],
      logs: {},
      preferences: { name: profileDisplayName?.trim() || accountLabel?.replace(/^@/, '') || 'Your space', weekStartsMonday: true },
      completionTimes: {},
    };
    if (accountData.preferences.avatarUrl) {
      try {
        accountData.preferences.avatarUrl = await createAccountAvatarUrl(userId);
      } catch {
        // Keep account access available if an avatar is missing or Storage is temporarily unavailable.
      }
    }
    setDemoMode(false);
    setStorageUser(userId);
    if (window.location.pathname !== '/app') history.pushState(null, '', '/app');
    renderApp(appRoot, accountData, accountLabel, userId);
    hideSignInTooltip?.();
    if (demoDialog) demoDialog.hidden = true;
    if (signIn) signIn.hidden = true;
    appRoot.hidden = false;
    appRoot.inert = false;
    appRoot.classList.add('is-entering');
    window.setTimeout(() => appRoot.classList.remove('is-entering'), 520);
  } catch (error) {
    showMessage(getErrorMessage(error, 'Unable to load your account data. Check the Supabase table permissions and try again.'), true);
  } finally {
    setBusy(false);
  }
}

async function getAccountLabel(user: { id: string; email?: string; is_anonymous?: boolean }): Promise<string | undefined> {
  if (!user.is_anonymous) return user.email;
  const { data } = await requireSupabase().from('veltrio_profiles').select('username').eq('user_id', user.id).maybeSingle();
  return data?.username ? `@${data.username}` : '@username';
}

async function restoreAnonymousAccount(_user: { id: string }): Promise<void> {
  // Anonymous Supabase sessions are device credentials. For username-based
  // spaces, that session ID differs from the profile/data owner ID, so resolve
  // the mapping before loading account data after a reload.
  const { data, error } = await requireSupabase().rpc('get_veltrio_profile_for_session');
  if (error) throw error;
  const profile = data as { user_id?: string; username?: string; display_name?: string } | null;
  if (!profile?.user_id) {
    setStorageUser(null);
    setSignInMode(true);
    showMessage('Please sign in to reopen your space.');
    return;
  }
  const username = profile.username;
  await openAccount(profile.user_id, username ? `@${username}` : '@username', undefined, profile.display_name);
}

function enterDemo(): void {
  setDemoMode(true);
  setStorageUser(null);
  if (window.location.pathname !== '/app') history.pushState(null, '', '/app');
  renderApp(appRoot, undefined, undefined, undefined, true);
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
  const displayName = (document.querySelector<HTMLInputElement>('#signin-name')?.value ?? '').trim();
  const username = (document.querySelector<HTMLInputElement>('#signin-username')?.value ?? '').trim().toLowerCase();
  const secretWord = document.querySelector<HTMLInputElement>('#signin-secret')?.value ?? '';
  if ((!signingIn && !displayName) || !/^[a-z0-9_@#-]{8,32}$/.test(username)) {
    showMessage(signingIn ? 'Use 8–32 characters: letters, numbers, underscore, @, #, or hyphen.' : 'Enter your name and a username with 8–32 characters: letters, numbers, underscore, @, #, or hyphen.', true);
    return;
  }
  if ([...secretWord].length < 6 || new TextEncoder().encode(secretWord).length > 72) {
    showMessage(new TextEncoder().encode(secretWord).length > 72 ? 'Your secret word is too long. Use up to 72 characters.' : 'Your secret word needs at least 6 characters.', true);
    return;
  }
  setBusy(true);
  showMessage(signingIn ? 'Checking your secret word…' : 'Creating your space…');
  try {
    const client = requireSupabase();
    if (signingIn) {
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      let sessionUser = sessionData.session?.user;
      if (!sessionUser?.is_anonymous) {
        const { data: anonymousData, error: anonymousError } = await client.auth.signInAnonymously();
        if (anonymousError) throw anonymousError;
        sessionUser = anonymousData.user ?? undefined;
      }
      if (!sessionUser) throw new Error('Could not start a Veltrio session. Please try again.');
      const { data: profile, error: profileError } = await client.rpc('verify_veltrio_secret', {
        p_username: username,
        p_secret_word: secretWord,
      });
      if (profileError) throw profileError;
      if (!profile?.user_id) throw new Error('Username or secret word is incorrect, or sign-in is temporarily locked.');
      await openAccount(profile.user_id, `@${profile.username}`, undefined, profile.display_name);
      return;
    }
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    let sessionUser = sessionData.session?.user;
    if (!sessionUser?.is_anonymous) {
      const { data: anonymousData, error: anonymousError } = await client.auth.signInAnonymously();
      if (anonymousError) throw anonymousError;
      sessionUser = anonymousData.user ?? undefined;
    }
    if (!sessionUser) throw new Error('Could not create your space. Please try again.');
    const { data: profile, error: profileError } = await client.rpc('create_veltrio_profile', {
      p_username: username,
      p_display_name: displayName,
      p_secret_word: secretWord,
    });
    if (profileError) {
      if (profileError.code === '23505') throw new Error('That username is already taken. Try another one.');
      throw profileError;
    }
    if (!profile?.user_id) throw new Error('Could not create your Veltrio profile. Please try again.');
    await openAccount(profile.user_id, `@${profile.username}`, undefined, profile.display_name);
  } catch (error) {
    showMessage(getErrorMessage(error, signingIn ? 'Could not sign in. Check your Supabase setup and try again.' : 'Could not create your space. Check your Supabase setup and try again.'), true);
  } finally {
    setBusy(false);
  }
});

document.querySelector<HTMLButtonElement>('#signin-mode-toggle')?.addEventListener('click', () => setSignInMode(!signingIn));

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
    setSignInMode(false);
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

window.addEventListener('veltrio:delete-account-request', async (event) => {
  const detail = (event as CustomEvent<{ accountUserId?: string; hasAvatar?: boolean }>).detail;
  try {
    if (!detail?.accountUserId) throw new Error('Could not identify the signed-in account. Please sign in again and retry.');
    await flushCloudSaves();
    if (detail.hasAvatar) await removeAccountAvatar(detail.accountUserId);
    const { error } = await requireSupabase().rpc('delete_veltrio_account');
    if (error) throw error;
    await requireSupabase().auth.signOut({ scope: 'local' });
    clearLocalAppData();
    setStorageUser(null);
    setDemoMode(false);
    window.dispatchEvent(new Event('veltrio:app-teardown'));
    appRoot.hidden = true;
    appRoot.inert = true;
    appRoot.replaceChildren();
    if (signIn) signIn.hidden = false;
    setSignInMode(false);
    for (const selector of ['#signin-name', '#signin-username', '#signin-secret']) {
      const input = document.querySelector<HTMLInputElement>(selector);
      if (input) input.value = '';
    }
    showMessage('Your account and saved data have been deleted.');
  } catch (error) {
    window.dispatchEvent(new CustomEvent('veltrio:notice', {
      detail: { title: 'Could not finish deleting your account', message: getErrorMessage(error, 'Please retry. If you had a profile photo, it may already have been removed.') },
    }));
  }
});

if (isSupabaseConfigured()) {
  requireSupabase().auth.getSession().then(({ data, error }) => {
    if (error) { showMessage(error.message, true); return; }
    if (data.session?.user?.is_anonymous) {
      void restoreAnonymousAccount(data.session.user).catch((restoreError: unknown) => {
        showMessage(getErrorMessage(restoreError, 'Unable to restore your saved session. Please sign in again.'), true);
      });
    } else if (data.session?.user) {
      void getAccountLabel(data.session.user).then((label) => openAccount(data.session!.user.id, label));
    } else if (window.location.pathname === '/app') {
      setSignInMode(true);
      showMessage('Sign in to open your space.');
    }
  });
} else if (window.location.pathname === '/app') {
  history.replaceState(null, '', '/signup');
}

appRoot.hidden = true;
appRoot.inert = true;
