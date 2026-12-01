# Obsidian Projects

**A.I. first project management in real time.**

A Jira-style card board inside Obsidian, with a CLI (`oprojects`) and an MCP server (`oprojects-mcp`) so that AI agents can
work on the same board.
Everything runs locally. **Every card is a Markdown note** with frontmatter: searchable, linkable (`[[OP-12]]`),
versionable and editable by hand. Changes made from anywhere (the board, the CLI, an agent, a sync client) show up
live on the open board.

![Board in Obsidian](docs/screenshots/board-dark.png)

| Details and comments (Obsidian, dark theme) | Phone layout (400 px) |
| --- | --- |
| ![Comments](docs/screenshots/comments.png) | ![Mobile](docs/screenshots/mobile-400px.png) |

## Installation

Everything ships from the [latest release](https://github.com/GustavoEklund/obsidian-projects/releases/latest), with one
version for the three pieces. You can install just the ones you want.

| Piece | Download | Needs |
| --- | --- | --- |
| Plugin | `main.js`, `manifest.json`, `styles.css` (or `obsidian-projects-<version>.zip`) | Obsidian ≥ 1.8.0 |
| CLI | `oprojects-<version>-<platform>` (`.tar.gz`, or `.zip` for Windows) | nothing: it is a single static binary |
| MCP server | `oprojects-mcp-<version>-<platform>` (`.tar.gz`, or `.zip` for Windows) | nothing: it is a single static binary |

### Install the plugin

Put `main.js`, `manifest.json` and `styles.css` in `<vault>/.obsidian/plugins/obsidian-projects/` (or unzip the `.zip`
into `<vault>/.obsidian/plugins/`, it already has that folder), reload Obsidian, then open *Settings → Community plugins*
and enable **Projects**. The [BRAT](https://github.com/TfTHacker/obsidian42-brat) plugin can install and update it too:
add `GustavoEklund/obsidian-projects` as a beta plugin.

### Install the CLI

Download the archive for your platform from the [latest release](https://github.com/GustavoEklund/obsidian-projects/releases/latest)
(`oprojects-<version>-<platform>`: Linux x64 and arm64, both static; macOS Intel and Apple Silicon; Windows x64 and arm64),
unpack it and put `oprojects` (`oprojects.exe` on Windows) on your `PATH`, for example on Linux:

```bash
tar -xzf oprojects-<version>-x86_64-unknown-linux-musl.tar.gz
install oprojects-<version>-x86_64-unknown-linux-musl/oprojects ~/.local/bin/
```

To update, do the same with the new release. On macOS the binary is not signed: run `xattr -d com.apple.quarantine oprojects`
once. Before 0.3.0 the CLI was a Node program, `oprojects.cjs`; it is deprecated and will not be attached to releases
after this one, so replace it with the native `oprojects`.

Then, from any folder inside a vault:

```bash
oprojects init --prefix OP --me "Your Name"
oprojects add "Fix login" -t bug -p high --due +3d
oprojects board
```

### Install the MCP server

See [MCP server → Install](#install) below.

### Checking the download

`SHA256SUMS.txt` lists the checksum of every file. With the files in one folder: `sha256sum -c --ignore-missing SHA256SUMS.txt`
(on macOS, `shasum -a 256 -c --ignore-missing SHA256SUMS.txt`).

### From source

Requires Node ≥ 20, and the Rust toolchain pinned in `.tool-versions` (`asdf install`) for the command line and the MCP server.

```bash
npm install
npm run build                       # the plugin (and the deprecated Node command line)
npm run build -w packages/mcp       # oprojects and oprojects-mcp, in packages/mcp/target/release/
npm run install:vault -- "/path/to/your/vault" --enable   # copies main.js, manifest.json, styles.css
ln -s "$PWD/packages/mcp/target/release/oprojects" ~/.local/bin/oprojects
```

Use `--link` instead of copying while developing (`npm run dev` rebuilds; reload the plugin in Obsidian).

Without `init` it works with the defaults (`Cards` folder, `OP` key). The vault is found through `--vault`,
`$OPROJECTS_VAULT`, or by walking up the folders until a `.obsidian` is found.

## What a card looks like

```markdown
---
key: OP-12
title: Fix redirect after login
status: doing          # column id
type: bug              # task | story | bug | epic
priority: high         # highest | high | medium | low | lowest
assignee: Ana
labels: [auth, backend]
due: 2026-10-20
estimate: 3
parent: OP-1           # epic
rank: X                # position in the column (fractional index)
created: 2026-10-01T10:00:00.000Z
updated: 2026-10-02T10:00:00.000Z
---
The description is the body of the note.

- [x] Reproduce
- [ ] Regression test     ← becomes the 1/2 counter on the card

## Comments

> [!comment|k3f9a,2026-10-14T17:02:00.000Z] Ana · 2026-10-14 14:02
> Only reproduces in Safari.
> - Markdown works in here
```

**Comments** live at the end of the note itself, in the `## Comments` section, one Obsidian *callout* per comment
(the part after `|` holds the id and the time; the title is what people read). That is why they also show up as boxes
in the note, are searchable, and can be edited by hand. A hand-written `> [!comment] Someone` without metadata counts too.
Editing the description never touches the comments section, and commenting only changes `updated` in the frontmatter.

Fields you add by hand and YAML comments are preserved on every edit.
The file is always `Cards/KEY-n.md`; moving or renaming the note does not break the card (the `key` is what counts).

## Projects

![Three projects on one board](docs/screenshots/projects-dark.png)

A board can hold several projects. A card belongs to the project its key starts with: `WEB-12` is a card of `WEB`,
whatever folder its note is in. The note never says which project it is in, so adding projects to an existing board moves
and rewrites no card.

- Each project has a **key** (2–10 letters or digits: the prefix of its cards), a **name**, an **emoji**, a **colour**, a
  **pattern** and, if it needs one, a **folder** of its own. They are set in *Settings → Projects*.
- The board shows **every project mixed together** by default. While more than one project is on the board, each card names
  its project (emoji and name) above the title. The **Project** filter in the toolbar narrows the board to one or more
  projects, and then the name is left off the cards, because it would repeat the same thing on all of them.
- The **colour** tints a project's cards (with a bar on their left edge). The **pattern** is a faint geometric drawing
  behind each card: dots, stripes, grid, waves, triangles, diamonds, zigzag, crosses, circles or hexagons. It is there for
  people who cannot tell the colours apart; with the written name and the emoji, a project is never recognised by colour
  alone. It sits behind the text and fades towards it, so reading does not get harder. A new project gets a colour and a
  pattern that the others do not use. Both can be turned off.
- The **emoji** comes from a picker like Confluence's: search (English or Portuguese), recently used, categories.
- **Where the cards live.** *Default cards folder* is where the projects without a folder of their own keep their cards.
  A project can have its own: any folder of the vault, such as the docs folder of a git repository that you linked into
  it (a symbolic link works). A project that was never named takes the name of the git repository that holds its folder
  (the nearest folder above it with a `.git`), not the name of the subfolder where the cards are. Obsidian only sees the
  inside of the vault, so a repository elsewhere has to be linked into it. Changing a folder does not move the notes.
- A new card goes to a project: the quick create has a project selector, which starts on the project the board is narrowed
  to, else on the one you used last.
- For agents and scripts, a card key says its project, so a bare number (`12`) is ambiguous once there are several
  projects and must be written `WEB-12`. `create_card` and `oprojects add` need the project (`--project WEB`, by key or
  name); `list_cards` and `oprojects list` can filter by project.
- A card cannot be moved to another project: its key would have to change, and with it every `[[link]]` and `parent` that
  names it.

A board saved before projects existed (one `prefix` in `data.json`) opens as a board with one project named after its key,
and the plugin writes the new shape the first time you change a setting. The new shape:

```json
{
  "version": 2,
  "board": {
    "folder": "Cards",
    "projects": [
      { "prefix": "WEB", "name": "Website", "emoji": "🌐", "color": "#0072b2", "pattern": "dots" },
      { "prefix": "API", "name": "Public API", "folder": "repos/api/docs/board" }
    ],
    "columns": [ … ]
  }
}
```

## Plugin

- **Board** with drag and drop between and within columns, WIP limits (turn red when exceeded), overdue/upcoming due dates,
  checklist progress, epic, labels, avatar and priority.
- **Details panel**: every field is editable and saves by itself. The description opens **rendered (Preview)**:
  click the text to edit (`Esc` or clicking away saves and goes back; selecting text to copy does not open the editor).
  Checklist checkboxes work right in the preview, in the description and in comments, and write to the note.
  Wide tables scroll inside themselves and images scale down; nothing widens the panel.
  **Resizable**: drag the left edge (or focus it and press `←/→`; `Shift` moves faster), double-click restores the default
  (420 px). The width is saved with the layout, with a 300 px minimum and a minimum space left for the board.
- **Comments**: a thread in the panel (author, time, rendered Markdown), edit/delete, `Ctrl+Enter` posts,
  a draft per card and a 💬 counter on the card. The author is your name in *Settings → Projects → My name*.
- **Notifications**: when someone else (a teammate, an AI agent) adds a comment to a card, you get a desktop notification
  with the card, the author and the start of the text; clicking it opens the card's note. With Obsidian in focus it is a
  short notice inside the app instead. Comments signed with *My name* (below) never notify, only comments added while
  Obsidian is running do, and *Settings → Projects → Notify me of new comments* turns it off.
- **Filters**: search (accent-insensitive, over title/key/label/description), project, assignee, type, priority, label,
  epic, "only mine". They are saved with the workspace layout.
- **Quick create** at the bottom of each column: `Enter` creates and stays open; first line = title, the rest = description.
  With several projects it asks which one.
- **Keyboard**: `Enter` opens · `Alt+←/→` changes column · `Alt+↑/↓` reorders · `/` searches · `c` creates · `Esc` closes.
  Right click: move, priority, assign to me, copy key/link, delete.
- **Commands**: *Open card board*, *Create card*, *Go to card…*.
- Responsive by **pane width** (not window width): works side by side with a note, in a split view, or on a phone.
- Theme: uses Obsidian's variables, so it follows any light/dark theme. The interface is available in English and
  Brazilian Portuguese (it follows Obsidian's language).

Settings: the default cards folder, [projects](#projects) (emoji, name, key, folder, colour, pattern, order), your name,
members, hiding old done cards (14 days by default), and columns (name, "done", WIP, order). Each column's `id` is stable:
renaming one does not touch any card. A project's key cannot change while it has cards, because it is part of their names.

## CLI

`oprojects` is a native program written in Rust, like the MCP server, and shares its code. It starts in a few milliseconds
and needs nothing installed.

```
oprojects add <title…> [--project KEY] [-t type] [-p priority] [-s column] [-a assignee] [-l a,b] [--due date] [--estimate n] [--parent KEY] [--body text|-]
oprojects list|ls [-s column] [-t type] [-p priority] [-a name|none|me] [-l label] [--parent KEY] [--project KEY] [-q text] [--mine] [--all]
oprojects board [--epics]            # kanban in the terminal, columns side by side
oprojects show <key>                 # the key can be OP-12 or just 12 (only while there is one project); lists the comments with their ids
oprojects comment|c <key> <text…|->  [--author name]        # comment ("-" reads from stdin)
oprojects comment <key> --edit <id> <text…|->   |   --rm <id>
oprojects move|mv <key> <column> [--before KEY | --after KEY]
oprojects edit <key> [--title …] [-p …] [--add-label x] [--rm-label y] [--due none] …   # "none" clears the field
oprojects rm <key>                   # goes to the vault's .trash/ (recoverable)
oprojects open <key>                 # opens it in Obsidian (obsidian://)
oprojects init | config
```

Global options in any position: `--vault <path>`, `--json`, `--no-color`. Dates accept `today`, `tomorrow`, `+3d`, `+2w`.
Exit codes: `0` ok · `1` validation/not-found error · `2` incorrect usage. With `--json` the output is stable for scripts.

## MCP server

`oprojects-mcp` lets an AI agent (Claude Code, Claude Desktop, Cursor, any MCP client) work on your board: list and
filter cards, read one with its comments, create, update, move, comment, delete, and hear about the cards it takes
while it works on them. It is written in Rust, runs locally and is built to be small: **about 5 MB of memory when idle,
11 MB with 2,000 cards indexed, a 3 MB binary**, and it answers in milliseconds. What it changes shows up live on an open
board, and the other way round.

### Install

Download the archive for your platform from the [latest release](https://github.com/GustavoEklund/obsidian-projects/releases/latest)
(`oprojects-mcp-<version>-<platform>`: Linux x64 and arm64, both static; macOS Intel and Apple Silicon; Windows x64 and arm64),
unpack it and put `oprojects-mcp` (`oprojects-mcp.exe` on Windows) on your `PATH`, for example on Linux:

```bash
tar -xzf oprojects-mcp-<version>-x86_64-unknown-linux-musl.tar.gz
install oprojects-mcp-<version>-x86_64-unknown-linux-musl/oprojects-mcp ~/.local/bin/
```

To update, do the same with the new release (`install` replaces a binary that is running; `cp` cannot). On macOS the
binary is not signed: run `xattr -d com.apple.quarantine oprojects-mcp` once. To build it yourself, run `asdf install` (Rust comes from
`.tool-versions`) and `npm run build -w packages/mcp`; the binary is `packages/mcp/target/release/oprojects-mcp`.

### Connect an agent

```bash
claude mcp add obsidian-projects -- oprojects-mcp --vault "/path/to/your/vault"
```

For a client that reads a JSON configuration (Claude Desktop, Cursor):

```json
{ "mcpServers": { "obsidian-projects": { "command": "oprojects-mcp", "args": ["--vault", "/path/to/your/vault"] } } }
```

Without `--vault` it uses `$OPROJECTS_VAULT`, or the nearest folder above the current one that has an `.obsidian` folder.
`oprojects-mcp --help` prints these commands.

### Tools

| Tool | What it does |
| --- | --- |
| `board_summary` | The projects, then cards per column, WIP limits, overdue and unassigned counts. A good first call. |
| `list_cards` | Cards in board order. Filters: `project` (key or name), `status`, `type`, `priority`, `assignee` (`me`, `none` or names), `labels`, `parent`, `text`, `include_archived`; `limit` (default 50, at most 200). |
| `get_card` | One card with its description and comments (with their ids). |
| `create_card` | A new card at the bottom of a column. `title` is required, and so is `project` (key or name) when the board has more than one; `due` accepts `YYYY-MM-DD`, `today`, `tomorrow`, `+3d`, `+2w`. |
| `update_card` | Changes fields; an omitted field is kept, `null` clears `assignee`, `due`, `estimate` or `parent`. |
| `move_card` | Moves a card to a column (id or name), optionally before or after another card. |
| `delete_card` | Moves the note to the vault's `.trash` (recoverable). |
| `add_comment`, `edit_comment`, `delete_comment` | A thread per card. Comments are signed with `author`, else `--author`, else "Agent". |

Answers are compact text, one line per card, because what the agent reads costs context. A mistake comes back as a tool
error that says what would be valid (for example the columns of the board), so the agent can correct itself.

### Options

| Option | |
| --- | --- |
| `--vault <path>` | The vault to serve. |
| `--read-only` | Registers only the three tools that read: the agent cannot change anything. |
| `--author <name>` | Signs the comments the agent adds ($`OPROJECTS_AUTHOR`; default "Agent"). Comments with this author are not reported back to the agent by [`watch`](#follow-the-cards-you-take). |
| `--updates <mode>` | How the agent hears about the cards it takes: `watch` (default), `channel` or `off`. [Details below](#follow-the-cards-you-take). |
| `--http` | Serves over HTTP instead of stdin/stdout, so one server can be shared by several clients (below). |
| `--port <n>` | With `--http`: the port (default 8765; `0` picks a free one). |
| `--token <secret>`, `--token-file <path>` | With `--http`: the bearer token ($`OPROJECTS_MCP_TOKEN`). |

`OPROJECTS_LOG=debug` prints diagnostics on stderr; a healthy server is silent.

### Follow the cards you take

An agent that takes a card wants to hear when someone comments on it, edits it or finishes it, whether it is busy with
something else or waiting for a prompt. A card is *taken* when a write made through `move_card` takes it out of the first
column (or back from a done column), or when `update_card` assigns it to the agent (the `--author` name). The answer of
that write then says how to follow the card:

```
Moved: OP-12 …

You took OP-12. To hear about it while you work or wait (comments, edits, done), start the Monitor tool with
timeout_ms 1800000 and this command: /usr/local/bin/oprojects-mcp watch --vault /path/to/vault --author Claude OP-12. …
```

The command is `oprojects-mcp watch <key>…`, made for the `Monitor` tool of Claude Code: every line it prints is one update,
which reaches a busy session with its next step and wakes an idle one, and it ends by itself when every card it follows is
done. It keeps nothing anywhere: the command is the subscription, so it ends with the session that started it. A monitor
lives at most 30 minutes, so the agent starts it again when it expires.

```
oprojects-mcp watch <key>… [--vault <path>] [--author <name>] [--settle <seconds>]
```

What it reports, one line for each card at a time:

- a **new or edited comment** (signed by anyone but `--author`), cut at 300 characters; `get_card` has the rest;
- the **column** a card was moved to, and a change to its **title, type, priority, assignee, labels, due date, estimate or
  parent**, and **description edits**;
- as the last line, that the card is **done** (it was moved to a done column) or **deleted**. Nothing follows it, and the
  command ends when no card is left. A card that is already done is said so and not followed.

The notes are read twice a second and a change is reported once the note has stayed the same for `--settle` seconds (3 by
default). The plugin saves while a person types, so a description written in forty saves is one line, and an edit that is
undone before it settles is none. Dragging a card inside its column is not a change.

Two limits, both from what a note records: it does not say who changed a field, so what the agent changed itself (moving
its own card to Review) comes back as an update too, and the instructions the server sends tell the agent to ignore those;
and `watch` only reads, so it is available with `--read-only` too (the agent runs it by hand there, since no tool takes
a card).

**`--updates channel`** is the other way, for clients that support *channels* (Claude Code's research preview): the
server follows the card itself and pushes each update into the session as a `notifications/claude/channel` message, with
no second process. Claude Code only listens to a custom channel when started with
`claude --dangerously-load-development-channels server:obsidian-projects`, and an organization can forbid that
(`channelsEnabled`), in which case the message is dropped without a word and `watch` is the way. It needs stdin and stdout
(not `--http`), because a server shared by several clients has no session to push to. `--updates off` turns all of this
off.

### One server for several clients (HTTP)

```bash
oprojects-mcp --http --token-file ~/.config/oprojects-mcp.token --vault "/path/to/your/vault"
claude mcp add --transport http obsidian-projects http://127.0.0.1:8765/mcp \
  --header "Authorization: Bearer $(cat ~/.config/oprojects-mcp.token)"
```

It listens on `127.0.0.1` only and requires the token on every request (compared in constant time). Requests whose `Host`
or `Origin` is not local are refused, which stops a web page from reaching it (DNS rebinding). With no token it generates
one and prints it once. The details are in [SECURITY.md](SECURITY.md) and
[packages/mcp/DESIGN.md](packages/mcp/DESIGN.md).

### How it stays faithful to the plugin and the CLI

The three read and write the same notes, so they must agree on every format. `packages/core` (TypeScript) is the
reference implementation; `packages/mcp` is a port of it, proved against a corpus of about 9,000 cases generated from the
TypeScript code (`npm run conformance`), plus more than 2,300 command lines that the TypeScript CLI ran and that `oprojects`
must answer with the same text, exit code and notes. CI fails if the corpus is stale, so a behavior change in the
TypeScript code cannot land without the Rust programs being made to match. Notes written by one are read back by the other
in the tests.

## Architecture

```
packages/
  core/     card model, YAML, ranking, filters and CardService: no Obsidian, no DOM (the reference implementation)
  cli/      oprojects in TypeScript (deprecated as a program): the reference the Rust command line is tested against
  plugin/   Obsidian plugin; ui/ does not import 'obsidian' (testable in a browser)
  mcp/      Rust: oprojects-mcp (the MCP server) and oprojects (the command line), a port of core proved against a corpus
```

The seam is the `Storage` interface (`packages/core/src/storage.ts`): `CardService` holds all the logic
(keys, ranking, validation, `resolved`, filters) and only asks for “list/read/create/modify/remove a file”.
There are two adapters in TypeScript, `FsStorage` (CLI) and `ObsidianStorage` (plugin, which uses `Vault.process`, atomic),
plus `MemoryStorage` for tests. The Rust programs have the same shape: a `Storage` trait, `FsStorage`, and the same
`CardService`; the server adds an in-memory index of the cards that file-system events keep current, and the command line
(`packages/mcp/src/cli`) reads the vault afresh on every run.

## Performance

The board reads from the **in-memory index** (`CardStore`), never from disk. On startup the plugin reads each note once;
after that, each vault event reloads only the affected note (batched). Rendering is incremental: each card has a
signature and is only redrawn when it changed; columns reuse elements by key; `content-visibility: auto`
skips layout for off-screen cards. Moving a card writes **one** note (fractional ranking, no renumbering of the column),
and the screen updates before the disk (with a rollback if the write fails).

Measured (Chrome, 2,000 cards, 1,665 visible; the measurement floor is ~33 ms because it waits for 2 frames):

| Operation | Result |
| --- | --- |
| First paint | ~145 ms (≈ 25 ms with 500 cards) |
| Editing a card | < 1 frame |
| Typing in the search | 1–2 frames |
| Clearing the search | ~40 ms |
| Scrolling the largest column | 60 fps |

Command line with 2,000 notes on disk (`npm run check:cli-perf`, which fails CI above its budgets): starting and printing
the version takes about 5 ms, `show` about 5 ms, `list` and `add` about 50 ms (they read and parse the YAML of every note).
The Node version it replaced took 50 ms to start and about 450 ms for `list`. If your vault grows past a few thousand
cards, the next win in the plugin is reading the frontmatter from Obsidian's `metadataCache` instead of re-parsing every
note on startup.

The MCP server is a long-lived process, so it keeps its own in-memory index (built in the background, so it is ready
to answer at once, and kept current by file-system events) and reads a single card from its note, so a read is always
fresh. Measured with the release binary on a vault of 2,000 realistic notes (`npm run check:mcp-perf`, which fails CI above
its budgets):

| | Result |
| --- | --- |
| Memory, idle | ~5 MB |
| Memory, 2,000 cards indexed | ~11 MB (about 16 MB with 5,000) |
| Time to `initialize` | ~7 ms |
| Index load, 2,000 notes | ~60 ms |
| Read tools (list, get, summary) | p95 ~1 ms |
| Text search over every description and comment | p95 ~3 ms |
| Writes (create, update, move, comment) | p95 ~2 ms |
| Memory growth over 240 writes | ~0.6 MB |

An idle Node.js process alone uses 42 MB, and a TypeScript MCP server built on the official SDK uses 66 MB: that gap
is why the server is written in Rust.

## Development

```bash
npm run check          # every quality gate, in the order CI runs them (see CONTRIBUTING.md)
npm run lint           # Oxlint
npm run format         # Oxfmt: formats the code (`format:check` only checks)
npm run typecheck      # strict TypeScript
npm test               # unit tests (vitest): core, cli, the plugin's store/host and its UI under jsdom
npm run test:coverage  # the same, with coverage thresholds
npm run test:ui        # browser: drags, filters, edits… on the real BoardUI (needs Chrome; CHROME=/path)
npm run test:obsidian  # inside the real Obsidian, with a throwaway vault and profile (OBSIDIAN=/path)
npm run test:smoke     # runs the built Node CLI as a real process against a throwaway vault
npm run dev            # rebuilds on change
npm run version:check  # every version in the repo agrees (part of `check`)
npm run seed           # fills ./dev-vault with 24 sample cards

npm run check:mcp      # the Rust programs: fmt, clippy, tests, release build, process tests, memory/latency budgets
npm run check:all      # `check` and `check:mcp`
npm run conformance    # regenerate the corpus that the Rust server is tested against, from the TypeScript core
```

- **Browser harness**: after `npm run build`, serve `packages/plugin` (`python3 -m http.server -d packages/plugin`)
  and open `/dev/harness.html?theme=dark&lang=en&width=520px`. It is the same `BoardUI` on top of an in-memory `CardService`.
- **The Rust programs** need the toolchain pinned in `.tool-versions` (`asdf install` reads it; CI installs the same version
  with `rustup`). Their tests include a corpus generated from `packages/core` and `packages/cli`: when you change behavior
  there, run `npm run conformance`, commit the result, and make `cargo test` pass. `npm run conformance:check` (a CI gate) fails
  when the corpus is stale.
- `test:obsidian` creates its own Obsidian profile (`--user-data-dir`) and talks to it over the DevTools Protocol in
  headless mode; it **does not open or change your Obsidian, your profile or your vaults**.

## Versioning and releases

The project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html), with a single version for the plugin,
the CLI and the core. Every change is recorded in the [CHANGELOG](CHANGELOG.md), and releases are published on
[GitHub](https://github.com/GustavoEklund/obsidian-projects/releases) when a version tag is pushed. What counts as a
breaking change and how a release is cut: [RELEASING.md](RELEASING.md). The project is still `0.x`: until `1.0.0`,
breaking changes bump the minor version and are flagged in the changelog.

## Contributing

Bug reports and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[The Unlicense](LICENSE): this is free and unencumbered software released into the public domain. Do whatever you want
with it. The released bundles include [`yaml`](https://github.com/eemeli/yaml) (ISC), whose notice is embedded at the
top of `main.js` and `oprojects.cjs`.

## Known limitations

- One board per vault, with one or more [projects](#projects). Keys are unique; if two notes share the same `key` (a sync
  conflict), the last one read wins. A card cannot change project, and a project's folder has to be inside the vault.
- The MCP server and the CLI read the board settings when they start: after adding a project or changing a folder in
  Obsidian, restart the server (the agent's session) to see it.
- No subtasks as cards, attachments or activity history (use the note body). Comments have no nested replies,
  mentions or reactions, and there is no control over who can edit/delete them (anyone who opens the vault can).
- `oprojects init` writes the plugin's `data.json`: run it **before** opening the plugin, or reload the plugin afterwards.
  Changing the configuration through the CLI while the plugin is open is not detected; changing it in the plugin's settings is (the CLI reads the same file).
- Creating two cards at the same time (plugin + CLI) is safe: the colliding key is dropped and the next one is used.
  Simultaneous edits to the **same** card have no conflict resolution (last write wins).
- The MCP server serves one vault, and its notion of "today" (for `due: today`) and the time shown in a comment's title
  use the time zone the server started in; a server left running across a daylight-saving change keeps the old offset
  until it restarts. Two *processes* editing the very same note at the same instant can still lose one of the edits
  (neither the plugin, the CLI nor the server holds a cross-process lock); creating cards at the same time is safe.
- Following cards: the notification of a new comment comes from the plugin, so Obsidian has to be running; and a change a
  card's own agent made comes back to it as an update, because the note does not say who wrote a field.
- The plugin uses only the Obsidian API (no Node) but **has not been tested on a phone**; dragging uses HTML5 DnD
  (on touch, use the context menu or `Alt+arrows`).
- When you remove a column in the settings, its cards appear in the first column (the notes do not change).
