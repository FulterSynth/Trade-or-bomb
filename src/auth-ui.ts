import {
  type User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth } from './firebase';
import { PASSWORD_MIN, nickError, nickToEmail } from './nick';

type Mode = 'login' | 'register';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function authErrorText(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Цей нік уже зайнятий. Оберіть інший або увійдіть.';
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Невірний нік або пароль.';
    case 'auth/weak-password':
      return `Пароль має бути щонайменше з ${PASSWORD_MIN} символів.`;
    case 'auth/too-many-requests':
      return 'Забагато спроб. Зачекайте хвилину й спробуйте знову.';
    case 'auth/network-request-failed':
      return 'Немає зв’язку із сервером. Перевірте інтернет.';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'Вхід ще не ввімкнений на сервері гри (Firebase → Authentication → Email/Password).';
    default:
      return 'Щось пішло не так. Спробуйте ще раз.';
  }
}

/** Shows the sign-in card until a player is signed in, and the player pill after. */
export function setupAuthUi(): void {
  const overlay = byId('auth');
  const form = byId<HTMLFormElement>('auth-form');
  const nickInput = byId<HTMLInputElement>('auth-nick');
  const passwordInput = byId<HTMLInputElement>('auth-password');
  const repeatRow = byId('auth-repeat-row');
  const repeatInput = byId<HTMLInputElement>('auth-repeat');
  const submit = byId<HTMLButtonElement>('auth-submit');
  const errorBox = byId('auth-error');
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-auth-mode]')];
  const player = byId('player');
  const playerNick = byId('player-nick');
  let mode: Mode = 'login';
  let busy = false;

  const setMode = (next: Mode) => {
    mode = next;
    for (const tab of tabs) tab.setAttribute('aria-selected', String(tab.dataset.authMode === mode));
    repeatRow.hidden = mode === 'login';
    repeatInput.required = mode === 'register';
    passwordInput.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    submit.textContent = mode === 'login' ? 'Увійти' : 'Зареєструватися';
    errorBox.hidden = true;
  };

  const showError = (text: string) => {
    errorBox.textContent = text;
    errorBox.hidden = false;
  };

  for (const tab of tabs) tab.addEventListener('click', () => setMode(tab.dataset.authMode as Mode));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const nick = nickInput.value.trim();
    const password = passwordInput.value;
    const problem =
      nickError(nick) ??
      (password.length < PASSWORD_MIN ? `Пароль має бути щонайменше з ${PASSWORD_MIN} символів` : null) ??
      (mode === 'register' && repeatInput.value !== password ? 'Паролі не збігаються' : null);
    if (problem) {
      showError(problem);
      return;
    }
    busy = true;
    submit.disabled = true;
    errorBox.hidden = true;
    try {
      if (mode === 'register') {
        const { user } = await createUserWithEmailAndPassword(auth, nickToEmail(nick), password);
        await updateProfile(user, { displayName: nick });
        showPlayer(user, nick);
      } else {
        await signInWithEmailAndPassword(auth, nickToEmail(nick), password);
      }
    } catch (error) {
      console.error(error);
      showError(authErrorText(error));
    } finally {
      busy = false;
      submit.disabled = false;
    }
  });

  byId('player-logout').addEventListener('click', () => void signOut(auth));
  // On a phone the name and the buttons open from a round button.
  const more = byId('player-more');
  const openPlayer = (open: boolean) => {
    player.classList.toggle('open', open);
    more.setAttribute('aria-expanded', String(open));
  };
  more.addEventListener('click', () => openPlayer(!player.classList.contains('open')));
  document.addEventListener('pointerdown', (e) => {
    if (!player.contains(e.target as Node)) openPlayer(false);
  });

  function showPlayer(user: User | null, nick = user?.displayName ?? ''): void {
    overlay.hidden = user !== null;
    player.hidden = user === null;
    openPlayer(false);
    playerNick.textContent = nick;
    if (!user) {
      passwordInput.value = '';
      repeatInput.value = '';
      nickInput.focus({ preventScroll: true });
    }
  }

  setMode('login');
  onAuthStateChanged(auth, (user) => showPlayer(user));
}
