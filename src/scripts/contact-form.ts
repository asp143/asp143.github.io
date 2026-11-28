export {};

type ContactPostHog = {
  capture: (eventName: string, properties?: Record<string, number | string>) => void;
};

const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
const DRAFT_STORAGE_KEY = 'ralphos:contact-draft';
const FALLBACK_EMAIL = 'ralphmungcal09@gmail.com';

const posthogCapture = (
  eventName: string,
  properties?: Record<string, number | string>
) => {
  (window as Window & { posthog?: ContactPostHog }).posthog?.capture(eventName, properties);
};

function initContactForm() {
  const modal = document.querySelector<HTMLDialogElement>('#contact-modal');
  const openTrigger = document.querySelector<HTMLElement>('#open-contact-modal');
  const form = document.querySelector<HTMLFormElement>('#contact-form');
  if (!modal || !openTrigger || !form) return;

  const statusEl = form.querySelector<HTMLElement>('.mail-status');
  const sendBtn = form.querySelector<HTMLButtonElement>('.mail-send');
  const closeBtn = form.querySelector<HTMLButtonElement>('.mail-modal-close');
  const nameInput = form.querySelector<HTMLInputElement>('#contact-name');
  const emailInput = form.querySelector<HTMLInputElement>('#contact-email');
  const messageInput = form.querySelector<HTMLTextAreaElement>('#contact-message');
  if (!statusEl || !sendBtn || !nameInput || !emailInput || !messageInput) return;

  const fields: Array<{
    input: HTMLInputElement | HTMLTextAreaElement;
    errorEl: HTMLElement | null;
    validate: (value: string) => string | null;
  }> = [
    {
      input: nameInput,
      errorEl: form.querySelector<HTMLElement>('#contact-name-error'),
      validate: (value) => (value.trim().length > 0 ? null : 'please enter your name.')
    },
    {
      input: emailInput,
      errorEl: form.querySelector<HTMLElement>('#contact-email-error'),
      validate: (value) => {
        const trimmed = value.trim();
        if (!trimmed) return 'please enter your email address.';
        return emailInput.validity.typeMismatch ? 'please enter a valid email address.' : null;
      }
    },
    {
      input: messageInput,
      errorEl: form.querySelector<HTMLElement>('#contact-message-error'),
      validate: (value) => (value.trim().length > 0 ? null : 'please write a short message.')
    }
  ];

  const setFieldError = (
    input: HTMLInputElement | HTMLTextAreaElement,
    errorEl: HTMLElement | null,
    message: string | null
  ) => {
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      if (errorEl) {
        errorEl.textContent = message;
        errorEl.hidden = false;
      }
    } else {
      input.removeAttribute('aria-invalid');
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.hidden = true;
      }
    }
  };

  const clearAllErrors = () => {
    fields.forEach(({ input, errorEl }) => setFieldError(input, errorEl, null));
  };

  const saveDraft = () => {
    try {
      sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          name: nameInput.value,
          email: emailInput.value,
          message: messageInput.value
        })
      );
    } catch {
      /* storage unavailable */
    }
  };

  const clearDraft = () => {
    try {
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
  };

  const restoreDraft = () => {
    try {
      const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { name?: string; email?: string; message?: string };
      if (!nameInput.value && parsed.name) nameInput.value = parsed.name;
      if (!emailInput.value && parsed.email) emailInput.value = parsed.email;
      if (!messageInput.value && parsed.message) messageInput.value = parsed.message;
    } catch {
      /* ignore malformed or unavailable storage */
    }
  };

  restoreDraft();
  fields.forEach(({ input, errorEl }) => {
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') {
        setFieldError(input, errorEl, null);
      }
      saveDraft();
    });
  });

  const setStatus = (state: 'sending' | 'success' | 'error' | '', text: string) => {
    statusEl.dataset.state = state;
    statusEl.textContent = text;
  };

  const setErrorWithMailto = () => {
    statusEl.dataset.state = 'error';
    statusEl.textContent = 'message not sent. your draft is saved here. try again or email ';
    const link = document.createElement('a');
    link.href = `mailto:${FALLBACK_EMAIL}`;
    link.textContent = FALLBACK_EMAIL;
    statusEl.append(link, '.');
  };

  openTrigger.addEventListener('click', (event) => {
    event.preventDefault();
    setStatus('', '');
    clearAllErrors();
    restoreDraft();
    // Re-center in case a previous drag moved it
    modal.style.left = '';
    modal.style.top = '';
    modal.style.margin = '';
    modal.showModal();
    nameInput.focus();
    posthogCapture('contact_modal_opened', { path: location.pathname });
  });

  closeBtn?.addEventListener('click', () => modal.close());

  // Drag the composer around by its title bar
  const bar = form.querySelector<HTMLElement>('.mail-composer-bar');
  if (bar) {
    let dragging = false;
    let pointerId = -1;
    let offsetX = 0;
    let offsetY = 0;
    let modalWidth = 0;
    let modalHeight = 0;

    const onPointerMove = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== pointerId) return;
      const maxLeft = window.innerWidth - modalWidth - 8;
      const maxTop = window.innerHeight - modalHeight - 8;
      modal.style.margin = '0';
      modal.style.left = `${Math.min(Math.max(event.clientX - offsetX, 8), maxLeft)}px`;
      modal.style.top = `${Math.min(Math.max(event.clientY - offsetY, 8), maxTop)}px`;
    };

    const endDrag = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== pointerId) return;
      dragging = false;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      if (bar.hasPointerCapture(event.pointerId)) {
        bar.releasePointerCapture(event.pointerId);
      }
      pointerId = -1;
      modal.classList.remove('mail-modal--dragging');
    };

    bar.addEventListener('pointerdown', (event) => {
      if (!window.matchMedia('(pointer: fine)').matches || event.button !== 0) return;
      if ((event.target as HTMLElement).closest('button')) return;
      const rect = modal.getBoundingClientRect();
      dragging = true;
      pointerId = event.pointerId;
      offsetX = event.clientX - rect.left;
      offsetY = event.clientY - rect.top;
      modalWidth = rect.width;
      modalHeight = rect.height;
      modal.classList.add('mail-modal--dragging');
      bar.setPointerCapture(event.pointerId);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);
    });
  }

  // Click on the backdrop (the dialog element itself) closes the modal
  modal.addEventListener('click', (event) => {
    if (event.target === modal) modal.close();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    let firstInvalid: HTMLInputElement | HTMLTextAreaElement | null = null;
    fields.forEach(({ input, errorEl, validate }) => {
      const error = validate(input.value);
      setFieldError(input, errorEl, error);
      if (error && !firstInvalid) firstInvalid = input;
    });
    if (firstInvalid) {
      setStatus('error', 'please check the highlighted fields.');
      (firstInvalid as HTMLInputElement | HTMLTextAreaElement).focus();
      return;
    }

    sendBtn.disabled = true;
    setStatus('sending', 'sending message…');

    let failureReason = 'network_error';

    try {
      const response = await fetch(WEB3FORMS_ENDPOINT, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) {
        failureReason = `http_${response.status}`;
        throw new Error('delivery failed');
      }

      let result: { success?: boolean };
      try {
        result = (await response.json()) as { success?: boolean };
      } catch {
        failureReason = 'invalid_response';
        throw new Error('invalid response');
      }
      if (!result.success) {
        failureReason = 'api_rejected';
        throw new Error('delivery rejected');
      }

      form.reset();
      clearDraft();
      clearAllErrors();
      setStatus('success', "message sent. i'll get back to you soon.");
      posthogCapture('contact_form_submitted', { path: location.pathname });
    } catch {
      setErrorWithMailto();
      posthogCapture('contact_form_error', {
        path: location.pathname,
        reason: failureReason
      });
    } finally {
      sendBtn.disabled = false;
    }
  });
}

initContactForm();
