// Our own confirm / prompt dialogs. The browser's (window.confirm, window.prompt) show the site address as a title
// ("tendorethane-code.github.io menyatakan") and cannot be styled.

interface AskOptions {
  title: string;
  message?: string;
  ok?: string;
  cancel?: string;
  /** Red confirm button for deleting. */
  danger?: boolean;
  /** Information only: one button, no cancel. */
  info?: boolean;
}

function open(o: AskOptions, input?: { value: string; placeholder?: string }): Promise<string | null> {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'sheet ask-sheet';
    d.innerHTML = `<form method="dialog" class="sheet-body"><h2></h2><p class="ask-msg"></p>${input ? '<input class="ask-input" maxlength="120" />' : ''}<div class="ask-actions"><button type="button" class="ghost ask-cancel"></button><button type="submit" class="ask-ok"></button></div></form>`;
    (d.querySelector('h2') as HTMLElement).textContent = o.title;
    const msg = d.querySelector('.ask-msg') as HTMLElement;
    msg.textContent = o.message ?? '';
    msg.hidden = !o.message;
    (d.querySelector('.ask-cancel') as HTMLElement).textContent = o.cancel ?? 'Batal';
    (d.querySelector('.ask-cancel') as HTMLElement).hidden = !!o.info;
    const ok = d.querySelector('.ask-ok') as HTMLButtonElement;
    ok.textContent = o.ok ?? 'OK';
    ok.classList.add(o.danger ? 'danger-fill' : 'primary');
    const field = d.querySelector<HTMLInputElement>('.ask-input');
    if (field && input) {
      field.value = input.value;
      field.placeholder = input.placeholder ?? '';
    }
    // Enter that only confirms a word on a phone keyboard (IME composition) must not submit the dialog.
    field?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) e.preventDefault();
    });
    let result: string | null = null;
    d.querySelector('form')!.addEventListener('submit', () => {
      result = field ? field.value : 'ok';
    });
    d.querySelector('.ask-cancel')!.addEventListener('click', () => d.close());
    d.addEventListener('click', (e) => {
      if (e.target === d) d.close();
    });
    d.addEventListener('close', () => {
      d.remove();
      resolve(result);
    });
    // Back to whatever opened the dialog afterwards (keyboard users keep their place).
    const opener = document.activeElement as HTMLElement | null;
    d.addEventListener('close', () => opener?.isConnected && opener.focus({ preventScroll: true }));
    document.body.appendChild(d);
    d.showModal();
    if (field) {
      field.focus();
      field.select();
    } else if (o.danger) (d.querySelector('.ask-cancel') as HTMLElement).focus(); // the safe choice first
    else ok.focus();
  });
}

export async function confirmDialog(o: AskOptions): Promise<boolean> {
  return (await open(o)) !== null;
}

export async function infoDialog(o: { title: string; message: string; ok?: string }): Promise<void> {
  await open({ ...o, ok: o.ok ?? 'Oke', info: true });
}

export async function promptDialog(o: AskOptions & { value?: string; placeholder?: string }): Promise<string | null> {
  return open(o, { value: o.value ?? '', placeholder: o.placeholder });
}
