// Our own confirm / prompt dialogs. The browser's (window.confirm, window.prompt) show the site address as a title
// ("tendorethane-code.github.io menyatakan") and cannot be styled.

import { nameDialog } from './a11y';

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
    nameDialog(d);
    d.showModal();
    if (field) {
      field.focus();
      field.select();
    } else if (o.danger) (d.querySelector('.ask-cancel') as HTMLElement).focus(); // the safe choice first
    else ok.focus();
  });
}

/** A question with more than two answers, one big button each. Null when closed without choosing. */
export function choiceDialog<T extends string>(o: { title: string; message?: string; choices: { id: T; label: string; hint?: string; primary?: boolean; danger?: boolean }[] }): Promise<T | null> {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'sheet ask-sheet';
    d.innerHTML = '<div class="sheet-body"><h2></h2><p class="ask-msg"></p><div class="ask-choices"></div><div class="ask-actions"><button type="button" class="ghost ask-cancel">Batal</button></div></div>';
    d.querySelector('h2')!.textContent = o.title;
    const msg = d.querySelector<HTMLElement>('.ask-msg')!;
    msg.textContent = o.message ?? '';
    msg.hidden = !o.message;
    let result: T | null = null;
    for (const c of o.choices) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `ask-choice${c.primary ? ' main' : ''}${c.danger ? ' danger' : ''}`;
      b.dataset.choice = c.id;
      b.innerHTML = '<b></b><small></small>';
      b.querySelector('b')!.textContent = c.label;
      const small = b.querySelector('small')!;
      small.textContent = c.hint ?? '';
      small.hidden = !c.hint;
      b.addEventListener('click', () => {
        result = c.id;
        d.close();
      });
      d.querySelector('.ask-choices')!.appendChild(b);
    }
    d.querySelector('.ask-cancel')!.addEventListener('click', () => d.close());
    d.addEventListener('click', (e) => {
      if (e.target === d) d.close();
    });
    const opener = document.activeElement as HTMLElement | null;
    d.addEventListener('close', () => {
      d.remove();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      resolve(result);
    });
    document.body.appendChild(d);
    nameDialog(d);
    d.showModal();
    (d.querySelector<HTMLElement>('.ask-choice.main') ?? d.querySelector<HTMLElement>('.ask-choice'))?.focus();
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
