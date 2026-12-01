import { CARD_TYPES, type CardType, type Project } from '@oprojects/core';
import { t } from '../i18n';
import { autosize, h } from './dom';

export interface ComposerHooks {
  type: CardType;
  onType(type: CardType): void;
  /** The board's projects when there are several (the card has to go to one of them); empty = nothing to choose. */
  projects: readonly Project[];
  /** Key of the project chosen at first. */
  project: string;
  onProject(project: string): void;
  /** Resolves when the card exists; the composer then clears itself for the next one. `project` is '' when there is no choice. */
  submit(title: string, body: string, type: CardType, project: string): Promise<void>;
  cancel(): void;
}

export interface Composer {
  el: HTMLElement;
  focus(): void;
}

/**
 * Inline "create card" form at the bottom of a column. Enter creates and keeps
 * the form open for rapid entry; Shift+Enter adds a line (first line = title,
 * the rest becomes the description); Esc closes.
 */
export function createComposer(hooks: ComposerHooks): Composer {
  let busy = false;
  const input = h('textarea', {
    class: 'op-composer-input',
    props: { rows: 2, placeholder: t('composer.placeholder') },
    attrs: { 'aria-label': t('composer.placeholder') },
  });
  const type = h(
    'select',
    { class: 'op-input op-composer-type', attrs: { 'aria-label': t('field.type') } },
    ...CARD_TYPES.map((x) => h('option', { text: t(`type.${x}`), props: { value: x } })),
  );
  type.value = hooks.type;
  type.addEventListener('change', () => hooks.onType(type.value as CardType));

  const project = hooks.projects.length
    ? h(
        'select',
        { class: 'op-input op-composer-project', attrs: { 'aria-label': t('field.project') } },
        ...hooks.projects.map((p) =>
          h('option', { text: p.emoji ? `${p.emoji} ${p.name}` : p.name, props: { value: p.prefix } }),
        ),
      )
    : null;
  if (project) {
    project.value = hooks.project;
    project.addEventListener('change', () => hooks.onProject(project.value));
  }

  const submit = async () => {
    if (busy) return;
    const [first = '', ...rest] = input.value.split('\n');
    const title = first.trim();
    if (!title) return;
    busy = true;
    try {
      await hooks.submit(title, rest.join('\n').trim(), type.value as CardType, project?.value ?? '');
      input.value = '';
      autosize(input);
    } catch {
      // The caller has already told the user what went wrong. Keep the text so nothing typed is lost;
      // letting the rejection escape would only surface as an unhandled promise rejection.
    } finally {
      busy = false;
      input.focus();
    }
  };

  input.addEventListener('input', () => autosize(input));
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submit();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      hooks.cancel();
    }
  });

  const el = h(
    'form',
    { class: 'op-composer', on: { submit: (e) => e.preventDefault() } },
    input,
    h('div', { class: 'op-composer-hint', text: t('composer.hint') }),
    h(
      'div',
      { class: 'op-composer-row' },
      project,
      type,
      h('span', { class: 'op-spacer' }),
      h('button', {
        class: 'op-btn',
        text: t('composer.cancel'),
        attrs: { type: 'button' },
        on: { click: () => hooks.cancel() },
      }),
      h('button', {
        class: 'op-btn-primary',
        text: t('create'),
        attrs: { type: 'button' },
        on: { click: () => void submit() },
      }),
    ),
  );
  return { el, focus: () => input.focus() };
}
