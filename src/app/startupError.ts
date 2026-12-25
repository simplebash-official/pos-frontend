import { t } from '@/shared/i18n/t';

/**
 * Shown when the app cannot start at all. Plain page elements, because the
 * part that failed is the one everything else is drawn with.
 */
export const showStartupError = (container: HTMLElement): void => {
  const title = document.createElement('h2');
  title.textContent = t('The app could not start');

  const message = document.createElement('p');
  message.textContent = t('Check your internet connection, then reload.');

  const reload = document.createElement('button');
  reload.type = 'button';
  reload.textContent = t('Reload');
  reload.addEventListener('click', () => window.location.reload());

  container.setAttribute('role', 'alert');
  container.className = 'startup-error';
  container.replaceChildren(title, message, reload);
};
