/**
 * Shows a clear message under the "I'm not a robot" box if someone tries to
 * send a form without ticking it, instead of letting the form go through and
 * fail on Netlify's or Google's side. The message disappears once the box is ticked.
 *
 * Applies to every form with a `.captcha` element (Contact, Prayer, Give).
 * Without JavaScript the reCAPTCHA can't load at all, so nothing changes then.
 */
type ReCaptcha = { getResponse: (widgetId?: number) => string };

const MESSAGE = 'Please check the “I’m not a robot” box, then send again.';
const recaptcha = () => (window as unknown as { grecaptcha?: ReCaptcha }).grecaptcha;

for (const form of document.querySelectorAll<HTMLFormElement>('form')) {
  const box = form.querySelector<HTMLElement>('.captcha');
  if (!box) continue;

  const error = document.createElement('p');
  error.className = 'form-error';
  error.setAttribute('role', 'alert');
  error.hidden = true;
  error.textContent = MESSAGE;
  box.after(error);

  let watching: number | undefined;
  const ticked = () => {
    try {
      return !!recaptcha()?.getResponse();
    } catch {
      return true; // widget not ready or not on this page: don't block the visitor
    }
  };

  // Capture phase, so this runs before the page's own submit handlers.
  form.addEventListener(
    'submit',
    (event) => {
      if (!recaptcha() || ticked()) {
        error.hidden = true;
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      error.hidden = false;
      box.scrollIntoView({ block: 'center', behavior: 'smooth' });
      // Hide the message as soon as the box gets ticked.
      clearInterval(watching);
      watching = window.setInterval(() => {
        if (ticked()) {
          error.hidden = true;
          clearInterval(watching);
        }
      }, 400);
    },
    { capture: true },
  );
}
