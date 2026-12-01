import { KEY_RE } from './card';

export interface Column {
  /** Stable id stored in each card's `status`. Never shown to the user. */
  id: string;
  /** Display name. Free to rename without touching any card. */
  name: string;
  /** Cards in a done column are "resolved": no overdue warning, hidden after `hideDoneAfterDays`. */
  done?: boolean;
  /** Work-in-progress limit; 0/undefined = unlimited. */
  wip?: number;
}

/**
 * The geometric patterns a project can give its cards, as a faint decoration behind the content. Colour alone is not
 * enough for everyone to tell projects apart, so a pattern is the second signal (the plugin draws them).
 */
export const PROJECT_PATTERNS = [
  'dots',
  'stripes',
  'grid',
  'waves',
  'triangles',
  'diamonds',
  'zigzag',
  'crosses',
  'circles',
  'hexagons',
] as const;
export type ProjectPattern = (typeof PROJECT_PATTERNS)[number];

/** Suggested project colours, picked to stay apart for the common kinds of colour blindness (Okabe-Ito and friends). */
export const PROJECT_COLORS: readonly string[] = [
  '#0072b2',
  '#e69f00',
  '#009e73',
  '#cc79a7',
  '#d55e00',
  '#56b4e9',
  '#8c6bb1',
  '#7a7a00',
  '#e41a1c',
  '#444444',
];

/** An emoji (or a few) at most; longer text is not an icon. Counted in code points, so a family or a flag is one. */
const MAX_EMOJI_CODE_POINTS = 12;

/**
 * A project of the board. Its key `prefix` is its identity: a card belongs to the project its key starts with
 * (`WEB-12` is a card of `WEB`), so the notes themselves never say which project they are in.
 */
export interface Project {
  /** Jira-style project key, unique on the board; cards are named `PREFIX-1`, `PREFIX-2`, ... */
  prefix: string;
  /** Display name (the key when nobody named it). */
  name: string;
  /** An emoji that stands for the project. */
  emoji?: string;
  /** `#rrggbb` (lower case): tints the project's cards. */
  color?: string;
  /** Pattern drawn behind the project's cards. */
  pattern?: ProjectPattern;
  /**
   * Vault-relative folder that holds this project's cards, for a project that lives elsewhere than the board's default
   * (say, in a git repository linked into the vault). Without it the project uses `BoardConfig.folder`.
   */
  folder?: string;
}

export interface BoardConfig {
  /** Vault-relative folder that holds the card notes of every project that has no folder of its own. */
  folder: string;
  /** At least one. The first is the default project (what a bare card number means while it is the only one). */
  projects: Project[];
  columns: Column[];
  /** Hide done cards resolved more than N days ago (0 = never hide). */
  hideDoneAfterDays: number;
  /** Who "I" am, for the "only mine" filter and `oprojects list --mine`. */
  me: string;
  /** Suggestions for the assignee field. */
  members: string[];
}

export const DEFAULT_COLUMNS: Column[] = [
  { id: 'todo', name: 'To Do' },
  { id: 'doing', name: 'In Progress' },
  { id: 'review', name: 'Review' },
  { id: 'done', name: 'Done', done: true },
];

export const DEFAULT_CONFIG: BoardConfig = {
  folder: 'Cards',
  projects: [{ prefix: 'OP', name: 'OP' }],
  columns: DEFAULT_COLUMNS,
  hideDoneAfterDays: 14,
  me: '',
  members: [],
};

const PREFIX_RE = /^[A-Z][A-Z0-9]{1,9}$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const COLUMN_ID_RE = /^[a-z0-9][a-z0-9_-]*$/;

export class ConfigError extends Error {}

export function isValidPrefix(prefix: string): boolean {
  return PREFIX_RE.test(prefix);
}

export function slugifyColumnId(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'column';
}

/** Folder without leading/trailing slashes or `.`/`..` segments. */
export function normalizeFolder(folder: string): string {
  const parts = folder
    .replace(/\\/g, '/')
    .split('/')
    .filter((p) => p && p !== '.' && p !== '..');
  return parts.join('/');
}

function str(v: unknown): string | undefined {
  return typeof v === 'string' ? v.trim() : undefined;
}

function normalizeColumns(raw: unknown): Column[] {
  if (!Array.isArray(raw)) return DEFAULT_COLUMNS.map((c) => Object.assign({}, c));
  const seen = new Set<string>();
  const out: Column[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const name = str(r.name) || str(r.id);
    if (!name) continue;
    let id = str(r.id) || slugifyColumnId(name);
    if (!COLUMN_ID_RE.test(id)) id = slugifyColumnId(id);
    if (seen.has(id)) continue; // ids must be unique; first wins
    seen.add(id);
    const col: Column = { id, name };
    if (r.done === true) col.done = true;
    if (typeof r.wip === 'number' && Number.isFinite(r.wip) && r.wip > 0) col.wip = Math.floor(r.wip);
    out.push(col);
  }
  return out.length ? out : DEFAULT_COLUMNS.map((c) => Object.assign({}, c));
}

export function isProjectPattern(v: unknown): v is ProjectPattern {
  return typeof v === 'string' && (PROJECT_PATTERNS as readonly string[]).includes(v);
}

/** `#RRGGBB` in any case -> lower case, anything else -> undefined. */
export function cleanColor(v: unknown): string | undefined {
  const s = str(v);
  return s !== undefined && COLOR_RE.test(s) ? s.toLowerCase() : undefined;
}

/** Trimmed, non-empty and short enough to be an icon. */
export function cleanEmoji(v: unknown): string | undefined {
  const s = str(v);
  return s && [...s].length <= MAX_EMOJI_CODE_POINTS ? s : undefined;
}

function normalizeProjects(raw: unknown, legacyPrefix: unknown): Project[] {
  const seen = new Set<string>();
  const out: Project[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const prefix = (str(r.prefix) ?? '').toUpperCase();
    if (!isValidPrefix(prefix) || seen.has(prefix)) continue; // keys are unique; the first wins
    seen.add(prefix);
    const project: Project = { prefix, name: str(r.name) || prefix };
    const emoji = cleanEmoji(r.emoji);
    if (emoji) project.emoji = emoji;
    const color = cleanColor(r.color);
    if (color) project.color = color;
    if (isProjectPattern(r.pattern)) project.pattern = r.pattern;
    const folder = normalizeFolder(str(r.folder) ?? '');
    if (folder) project.folder = folder;
    out.push(project);
  }
  if (out.length) return out;
  // A board saved before projects existed (`prefix` at the top level), or nothing usable: one project.
  const prefix = (str(legacyPrefix) ?? '').toUpperCase();
  const key = isValidPrefix(prefix) ? prefix : DEFAULT_CONFIG.projects[0]!.prefix;
  return [{ prefix: key, name: key }];
}

/**
 * Tolerant loader for hand-edited / partially missing settings: anything
 * invalid falls back to the default instead of throwing.
 */
export function normalizeConfig(raw: unknown): BoardConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const hide =
    typeof r.hideDoneAfterDays === 'number' && r.hideDoneAfterDays >= 0
      ? Math.floor(r.hideDoneAfterDays)
      : DEFAULT_CONFIG.hideDoneAfterDays;
  return {
    folder: normalizeFolder(str(r.folder) ?? '') || DEFAULT_CONFIG.folder,
    projects: normalizeProjects(r.projects, r.prefix),
    columns: normalizeColumns(r.columns),
    hideDoneAfterDays: hide,
    me: str(r.me) ?? '',
    members: Array.isArray(r.members) ? [...new Set(r.members.map((m) => str(m)).filter((m): m is string => !!m))] : [],
  };
}

export function columnById(config: BoardConfig, id: string): Column | undefined {
  return config.columns.find((c) => c.id === id);
}

/** The column a card is displayed in; unknown statuses fall back to the first column. */
export function displayColumn(config: BoardConfig, status: string): Column {
  return columnById(config, status) ?? config.columns[0]!;
}

export function isDoneStatus(config: BoardConfig, status: string): boolean {
  return !!columnById(config, status)?.done;
}

/** Accepts a column id or (case-insensitive) display name. */
export function resolveColumn(config: BoardConfig, idOrName: string): Column | undefined {
  const needle = idOrName.trim().toLowerCase();
  return config.columns.find((c) => c.id === needle || c.name.toLowerCase() === needle);
}

/** The key of a card without its number: `WEB-12` -> `WEB` (undefined when `key` is not shaped like a key). */
export function keyPrefix(key: string): string | undefined {
  return KEY_RE.exec(key)?.[1];
}

/** The project a card key belongs to; undefined when its prefix is not one of the board's projects. */
export function projectOf(config: BoardConfig, key: string): Project | undefined {
  const prefix = keyPrefix(key);
  return prefix === undefined ? undefined : config.projects.find((p) => p.prefix === prefix);
}

/** A project by key or by display name, trimmed and case-insensitive. */
export function resolveProject(config: BoardConfig, keyOrName: string): Project | undefined {
  const needle = keyOrName.trim().toLowerCase();
  return config.projects.find((p) => p.prefix.toLowerCase() === needle || p.name.toLowerCase() === needle);
}

/** Whether cards of more than one project can be on the board (so a card should say which one it is in). */
export function isMultiProject(config: BoardConfig): boolean {
  return config.projects.length > 1;
}

/** Where a project's cards live: its own folder, else the board's default. */
export function projectFolder(config: BoardConfig, project: Project): string {
  return project.folder ?? config.folder;
}

/**
 * Every folder that holds cards, each once. Listing a folder is recursive, so a folder inside another one is already
 * covered and left out (listing both would read its notes twice).
 */
export function cardFolders(config: BoardConfig): string[] {
  const all = [...new Set([config.folder, ...config.projects.map((p) => projectFolder(config, p))])];
  return all.filter((f) => !all.some((other) => other !== f && f.startsWith(`${other}/`)));
}
