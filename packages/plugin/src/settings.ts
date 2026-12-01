import {
  DEFAULT_CONFIG,
  PROJECT_COLORS,
  PROJECT_PATTERNS,
  isValidPrefix,
  keyPrefix,
  normalizeFolder,
  slugifyColumnId,
  type BoardConfig,
  type Column,
  type Project,
  type ProjectPattern,
} from '@oprojects/core';
import { Notice, PluginSettingTab, Setting, normalizePath, type App, type TextComponent } from 'obsidian';
import { t } from './i18n';
import type CardsPlugin from './main';
import { gitRootName } from './project-folder';
import { freshKey, nextLook } from './project-look';
import { h } from './ui/dom';
import { openEmojiPicker } from './ui/emoji-picker';

/** Commit a text field when it loses focus or Enter is pressed (not on every keystroke: each commit rescans/saves). */
function commitOnBlur(text: TextComponent, commit: (value: string) => void): TextComponent {
  const el = text.inputEl;
  el.addEventListener('blur', () => commit(text.getValue()));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') el.blur();
  });
  return text;
}

export class CardsSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: CardsPlugin,
  ) {
    super(app, plugin);
  }

  override display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const cfg = () => this.plugin.config;
    const save = (patch: Partial<BoardConfig>) => this.plugin.updateConfig({ ...cfg(), ...patch });

    new Setting(containerEl)
      .setName(t('settings.folder'))
      .setDesc(t('settings.folder.desc'))
      .addText((text) =>
        commitOnBlur(text.setPlaceholder(DEFAULT_CONFIG.folder).setValue(cfg().folder), (v) => {
          const folder = normalizeFolder(v) || DEFAULT_CONFIG.folder;
          text.setValue(folder);
          if (folder !== cfg().folder) void save({ folder });
        }),
      );

    this.renderProjects(containerEl);

    new Setting(containerEl)
      .setName(t('settings.me'))
      .setDesc(t('settings.me.desc'))
      .addText((text) =>
        commitOnBlur(text.setValue(cfg().me), (v) => v.trim() !== cfg().me && void save({ me: v.trim() })),
      );

    new Setting(containerEl)
      .setName(t('settings.members'))
      .setDesc(t('settings.members.desc'))
      .addText((text) =>
        commitOnBlur(text.setPlaceholder('Ana, Bruno').setValue(cfg().members.join(', ')), (v) => {
          const members = v
            .split(',')
            .map((m) => m.trim())
            .filter(Boolean);
          if (members.join('\n') !== cfg().members.join('\n')) void save({ members });
        }),
      );

    new Setting(containerEl)
      .setName(t('settings.hide'))
      .setDesc(t('settings.hide.desc'))
      .addText((text) => {
        text.inputEl.type = 'number';
        text.inputEl.min = '0';
        return commitOnBlur(text.setValue(String(cfg().hideDoneAfterDays)), (v) => {
          const days = Math.max(0, Math.floor(Number(v)) || 0);
          text.setValue(String(days));
          if (days !== cfg().hideDoneAfterDays) void save({ hideDoneAfterDays: days });
        });
      });

    new Setting(containerEl)
      .setName(t('settings.notify'))
      .setDesc(t('settings.notify.desc'))
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.notifyComments).onChange((on) => void this.plugin.setNotifyComments(on)),
      );

    this.renderColumns(containerEl);
  }

  /** One block per project: emoji, name and key on a row, then its colour and its pattern. */
  private renderProjects(containerEl: HTMLElement): void {
    new Setting(containerEl).setName(t('settings.projects')).setDesc(t('settings.projects.desc')).setHeading();

    const cfg = () => this.plugin.config;
    const projects = () => this.plugin.config.projects;
    const saveProjects = async (next: Project[]) => {
      await this.plugin.updateConfig({ ...this.plugin.config, projects: next });
      this.display();
    };
    const replace = (i: number, patch: Partial<Project>) =>
      projects().map((p, idx) => (idx === i ? Object.assign({}, p, patch) : p));
    const cardsOf = (prefix: string) => this.plugin.store.all().filter((c) => keyPrefix(c.key) === prefix).length;

    projects().forEach((project, i) => {
      const block = containerEl.createDiv({ cls: 'op-setting-project' });
      const cards = cardsOf(project.prefix);

      new Setting(block)
        .setClass('op-setting-project-head')
        .addButton((b) =>
          b
            .setButtonText(project.emoji ?? '＋')
            .setTooltip(t('settings.project.emoji'))
            .onClick(() =>
              openEmojiPicker({
                anchor: b.buttonEl,
                value: project.emoji ?? '',
                onPick: (emoji) => void saveProjects(replace(i, { emoji: emoji || undefined })),
              }),
            ),
        )
        .addText((text) => {
          text.inputEl.setAttribute('aria-label', t('settings.project.name'));
          return commitOnBlur(
            text.setPlaceholder(t('settings.project.name')).setValue(project.name),
            (v) => v.trim() && v.trim() !== project.name && void saveProjects(replace(i, { name: v.trim() })),
          );
        })
        .addText((text) => {
          text.inputEl.setAttribute('aria-label', t('settings.project.key'));
          text.inputEl.classList.add('op-setting-project-key');
          // The key is part of every card's name: it cannot change once the project has cards.
          if (cards) {
            text.setDisabled(true);
            text.inputEl.title = t('settings.project.keyLocked', { n: cards });
          }
          return commitOnBlur(text.setPlaceholder(t('settings.project.key')).setValue(project.prefix), (v) => {
            const key = v.trim().toUpperCase();
            if (key === project.prefix) return;
            if (!isValidPrefix(key)) {
              new Notice(t('settings.invalidPrefix'));
              text.setValue(project.prefix);
            } else if (projects().some((p) => p.prefix === key)) {
              new Notice(t('settings.project.keyTaken', { key }));
              text.setValue(project.prefix);
            } else {
              text.setValue(key);
              void saveProjects(
                replace(i, { prefix: key, name: project.name === project.prefix ? key : project.name }),
              );
            }
          });
        })
        .addExtraButton((b) =>
          b
            .setIcon('arrow-up')
            .setTooltip(t('settings.project.up'))
            .setDisabled(i === 0)
            .onClick(() => {
              const next = [...projects()];
              [next[i - 1], next[i]] = [next[i]!, next[i - 1]!];
              void saveProjects(next);
            }),
        )
        .addExtraButton((b) =>
          b
            .setIcon('arrow-down')
            .setTooltip(t('settings.project.down'))
            .setDisabled(i === projects().length - 1)
            .onClick(() => {
              const next = [...projects()];
              [next[i + 1], next[i]] = [next[i]!, next[i + 1]!];
              void saveProjects(next);
            }),
        )
        .addExtraButton((b) =>
          b
            .setIcon('trash')
            .setTooltip(t('settings.project.remove'))
            .onClick(async () => {
              if (projects().length <= 1) return void new Notice(t('settings.project.last'));
              const ok =
                !cards ||
                (await this.plugin.host.confirm(
                  t('settings.project.removeConfirm', { name: project.name, n: cards }),
                  t('settings.project.removeButton'),
                ));
              if (ok) void saveProjects(projects().filter((_, idx) => idx !== i));
            }),
        );

      new Setting(block)
        .setClass('op-setting-project-look')
        .setName(t('settings.project.folder'))
        .setDesc(t('settings.project.folder.desc'))
        .addText((text) =>
          commitOnBlur(text.setPlaceholder(cfg().folder).setValue(project.folder ?? ''), async (v) => {
            const folder = normalizeFolder(v) || undefined;
            text.setValue(folder ?? '');
            if (folder === project.folder) return;
            // A project that was never named keeps the name of the repository its cards are in.
            const before = await this.repositoryName(project.folder);
            const unnamed = [project.prefix, t('settings.project.new'), before].includes(project.name);
            const name = (folder && unnamed && (await this.repositoryName(folder))) || project.name;
            void saveProjects(replace(i, { folder, name }));
          }),
        );
      new Setting(block)
        .setClass('op-setting-project-look')
        .setName(t('settings.project.color'))
        .then((row) => this.renderColors(row.controlEl, project, (color) => void saveProjects(replace(i, { color }))));
      new Setting(block)
        .setClass('op-setting-project-look')
        .setName(t('settings.project.pattern'))
        .then((row) =>
          this.renderPatterns(row.controlEl, project, (pattern) => void saveProjects(replace(i, { pattern }))),
        );
    });

    new Setting(containerEl).addButton((b) =>
      b.setButtonText(t('settings.project.add')).onClick(() => {
        const prefix = freshKey(projects());
        void saveProjects([...projects(), { prefix, name: t('settings.project.new'), ...nextLook(projects()) }]);
      }),
    );
  }

  /** The name of the git repository that holds `folder` (inside the vault), if there is one. */
  private async repositoryName(folder: string | undefined): Promise<string | undefined> {
    if (!folder) return undefined;
    const { vault } = this.app;
    return gitRootName(
      folder,
      (dir) => vault.adapter.exists(normalizePath(dir ? `${dir}/.git` : '.git')),
      vault.getName(),
    );
  }

  /** The colour choices: the suggested palette, a custom colour, and none. */
  private renderColors(el: HTMLElement, project: Project, pick: (color: string | undefined) => void): void {
    const swatch = (color: string | undefined, label: string) =>
      h('button', {
        class: `op-swatch${color === undefined ? ' op-swatch-none' : ''}`,
        attrs: {
          type: 'button',
          'aria-label': label,
          'aria-pressed': String(project.color === color),
          title: label,
        },
        style: color ? { '--op-project': color } : {},
        on: { click: () => pick(color) },
      });
    const custom = h('input', {
      class: 'op-swatch-custom',
      props: { type: 'color', value: project.color ?? PROJECT_COLORS[0] },
      attrs: { 'aria-label': t('settings.project.customColor'), title: t('settings.project.customColor') },
    });
    custom.addEventListener('change', () => pick(custom.value));
    el.classList.add('op-setting-swatches');
    el.append(
      swatch(undefined, t('settings.project.noColor')),
      ...PROJECT_COLORS.map((color) => swatch(color, color)),
      custom,
    );
  }

  /** The pattern choices, each drawn in the project's colour, and none. */
  private renderPatterns(el: HTMLElement, project: Project, pick: (pattern: ProjectPattern | undefined) => void): void {
    const choice = (pattern: ProjectPattern | undefined) => {
      const label = pattern ? t(`pattern.${pattern}`) : t('settings.project.noPattern');
      const btn = h('button', {
        class: `op-pattern-btn${pattern ? ' op-patterned' : ' op-pattern-none'}`,
        attrs: {
          type: 'button',
          'aria-label': label,
          'aria-pressed': String(project.pattern === pattern),
          title: label,
        },
        on: { click: () => pick(pattern) },
      });
      if (pattern) btn.dataset.pattern = pattern;
      if (project.color) btn.style.setProperty('--op-project', project.color);
      return btn;
    };
    el.classList.add('op-setting-swatches');
    el.append(choice(undefined), ...PROJECT_PATTERNS.map((p) => choice(p)));
  }

  private renderColumns(containerEl: HTMLElement): void {
    new Setting(containerEl).setName(t('settings.columns')).setDesc(t('settings.columns.desc')).setHeading();

    const columns = () => this.plugin.config.columns;
    const saveColumns = async (next: Column[]) => {
      await this.plugin.updateConfig({ ...this.plugin.config, columns: next });
      this.display();
    };
    const replace = (i: number, patch: Partial<Column>) =>
      columns().map((c, idx) => (idx === i ? Object.assign({}, c, patch) : c));

    columns().forEach((column, i) => {
      new Setting(containerEl)
        .setClass('op-setting-column')
        .setName(`#${i + 1}`)
        // The id is what cards store and what the CLI accepts (`oprojects move 12 ${column.id}`).
        .setDesc(`id: ${column.id}`)
        .addText((text) =>
          commitOnBlur(
            text.setPlaceholder(t('settings.column.name')).setValue(column.name),
            (v) => v.trim() && v.trim() !== column.name && void saveColumns(replace(i, { name: v.trim() })),
          ),
        )
        .addToggle((toggle) =>
          toggle
            .setTooltip(t('settings.column.done'))
            .setValue(!!column.done)
            .onChange((done) => void saveColumns(replace(i, { done: done || undefined }))),
        )
        .addText((text) => {
          text.inputEl.type = 'number';
          text.inputEl.min = '0';
          text.inputEl.style.width = '64px';
          return commitOnBlur(
            text.setPlaceholder(t('settings.column.wip')).setValue(column.wip ? String(column.wip) : ''),
            (v) => {
              const wip = Math.max(0, Math.floor(Number(v)) || 0);
              if (wip !== (column.wip ?? 0)) void saveColumns(replace(i, { wip: wip || undefined }));
            },
          );
        })
        .addExtraButton((b) =>
          b
            .setIcon('arrow-left')
            .setTooltip(t('settings.column.up'))
            .setDisabled(i === 0)
            .onClick(() => {
              const next = [...columns()];
              [next[i - 1], next[i]] = [next[i]!, next[i - 1]!];
              void saveColumns(next);
            }),
        )
        .addExtraButton((b) =>
          b
            .setIcon('arrow-right')
            .setTooltip(t('settings.column.down'))
            .setDisabled(i === columns().length - 1)
            .onClick(() => {
              const next = [...columns()];
              [next[i + 1], next[i]] = [next[i]!, next[i + 1]!];
              void saveColumns(next);
            }),
        )
        .addExtraButton((b) =>
          b
            .setIcon('trash')
            .setTooltip(t('settings.column.remove'))
            .onClick(() => {
              if (columns().length <= 1) return void new Notice(t('settings.column.last'));
              void saveColumns(columns().filter((_, idx) => idx !== i));
            }),
        );
    });

    new Setting(containerEl).addButton((b) =>
      b.setButtonText(t('settings.column.add')).onClick(() => {
        const taken = new Set(columns().map((c) => c.id));
        const base = slugifyColumnId(t('settings.column.name'));
        let id = base;
        for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
        void saveColumns([
          ...columns(),
          { id, name: t('settings.column.name') + (id === base ? '' : ` ${id.slice(base.length + 1)}`) },
        ]);
      }),
    );
  }
}
