/** The soft cut around a restart: the page fades out before it, and back in once after it. */
const FLAG = 'pos-just-restarted';
const OUT = 'app-restarting';
const FADE_MS = 300;

/** Call right before the reload or relaunch. */
export const fadeOutForRestart = () => {
  // localStorage, because a desktop relaunch drops sessionStorage.
  localStorage.setItem(FLAG, '1');
  document.body.classList.add(OUT);
  return new Promise<void>((resolve) => setTimeout(resolve, FADE_MS));
};

/** The restart failed: bring the page back. */
export const cancelRestartFade = () => {
  localStorage.removeItem(FLAG);
  document.body.classList.remove(OUT);
};

export const fadeInAfterRestart = (root: HTMLElement) => {
  if (localStorage.getItem(FLAG) === null) return;
  localStorage.removeItem(FLAG);
  root.classList.add('app-restarted');
};
