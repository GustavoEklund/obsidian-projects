# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). What counts as the public API, and how releases
are cut, is described in [RELEASING.md](RELEASING.md).

## [Unreleased]

## [0.5.0] - 2026-12-01

### Added

- **Projects.** A board can hold several projects, told apart by their key (`WEB-12` is a card of `WEB`), so no note
  changes. By default the board shows every project mixed together, and each card names its project (emoji and name)
  while more than one is on the board. A **Project** filter in the toolbar narrows it; the quick create asks which project
  a new card is for. *Settings → Projects* gives each project a name, a key, an emoji, a colour and a pattern.
- **Colour and pattern.** A project's colour tints its cards; its pattern (dots, stripes, grid, waves, triangles,
  diamonds, zigzag, crosses, circles, hexagons) is drawn faintly behind them, for people who cannot tell the colours
  apart. A new project gets a colour and a pattern the others do not use.
- **An emoji picker** for projects, like Confluence's: search in English or Portuguese, recently used, categories.
- **A folder per project.** *Default cards folder* is where projects without one keep their cards; a project can have its
  own (say, the docs folder of a git repository linked into the vault), and then takes the repository's name if it was
  never named.
- `--project` on `oprojects add`, `list` and `board`; `project` on the MCP tools `create_card` and `list_cards`;
  `board_summary` lists the projects.

### Changed

- **BREAKING: the settings file and `oprojects config --json`.** `board.prefix` became `board.projects` (`version` 2), and
  `oprojects config --json` shows `projects` instead of `prefix`. A board saved with a `prefix` still opens, as one project
  named after its key, and no note changes; a program that reads `data.json` or that output has to read `projects`.
- With several projects a bare card number (`12`) is ambiguous: write the key (`WEB-12`). `create_card` and `oprojects
  add` need the project. With one project nothing changes.

## [0.4.0] - 2026-10-31

### Added

- **Follow the cards an agent takes.** When a write through `move_card` takes a card out of the first column, or
  `update_card` assigns it to the agent, the answer now says how to hear about the card while the agent works or waits:
  start the Monitor tool of Claude Code with `oprojects-mcp watch <key>`. The new `watch` command prints one line for each
  comment, edit or move, and a last one when the card is done (or deleted), and then ends. It reads the notes and keeps
  nothing, reports a change once the note has stayed the same for 3 seconds, and does not report the agent's own comments.
- `--updates <watch|channel|off>` chooses how the agent hears about the cards it takes. `channel` follows them inside the
  server and pushes the updates to the client as `notifications/claude/channel` messages (Claude Code's channels, a
  research preview that an organization can block); it needs stdin and stdout, not `--http`.
- **Notifications in the plugin.** A comment added by someone else shows a desktop notification (a notice inside the app
  when Obsidian has the focus). *Settings → Projects → Notify me of new comments* turns it off.

### Changed

- The answers of `move_card` and `update_card` carry one more paragraph when the write takes a card, and the server's
  instructions mention it. `--updates off` brings the old answers back.

## [0.3.0] - 2026-10-16

### Added

- **The command line is a native program now.** `oprojects` is written in Rust, like the MCP server, and shares its code:
  no Node to install, a start of about 5 ms instead of 50, and a file of 1 MB. The commands, the options, the output
  and the exit codes are the ones of the Node version, which it is tested against on more than 2,300 command lines.
  Binaries for Linux (x64, arm64), macOS (Intel, Apple Silicon) and Windows (x64, arm64) are attached to each release,
  next to the ones of the MCP server.

### Deprecated

- `oprojects.cjs`, the Node version of the command line, is still attached to this release and still works, but it will
  not be attached to the next one: install the native `oprojects` instead (see the README).

### Fixed

- `oprojects add --due +99999999d` (a relative date of more than seven digits) complained about the date
  `"NaN-NaN-NaN"`; it now says that `+99999999d` is not a date.
- `oprojects move OP-1 todo --before OP-4`, when `OP-4` is in another column, is reported like any other mistake in the
  request: as `{"error": …}` with `--json`.
- `oprojects list --mine` sent people to "Settings → Cards" for their name; the setting is under "Projects".

## [0.2.0] - 2026-10-16

### Added

- **MCP server** (`oprojects-mcp`), written in Rust so that it stays small: about 5 MB of memory when idle and 11 MB with
  2,000 cards indexed, a 3 MB binary, answers in milliseconds. Ten tools (`board_summary`, `list_cards`, `get_card`,
  `create_card`, `update_card`, `move_card`, `delete_card`, `add_comment`, `edit_comment`, `delete_comment`) over stdio, or
  over HTTP with `--http` (loopback only, bearer token required) to share one server between clients; `--read-only` offers
  only the tools that read. Binaries for Linux (x64, arm64), macOS (Intel, Apple Silicon) and Windows (x64, arm64) are
  attached to each release.

### Fixed

- Deleting several notes with the same name at the same time could lose one of them: the trash name was checked and then
  renamed over, so parallel removals overwrote each other.

## [0.1.0] - 2026-10-15

First release. While the version is `0.x`, anything may change between minor versions; breaking changes are
called out here.

### Added

- **Plugin**: a Jira-style board where every card is a Markdown note with frontmatter. Drag and drop between and
  within columns, WIP limits, due dates, checklist progress, epics, labels, assignees and priorities.
- **Details panel**: every field editable and saved automatically; the description opens rendered (Preview)
  and switches to the editor on click; checklist checkboxes work in the preview; the panel is resizable and
  wide content (tables, code, images) stays inside it.
- **Comments**: a thread per card stored in the note itself, under `## Comments`, as one Obsidian callout per comment.
- Filters (search, assignee, type, priority, label, epic, "only mine"), quick create, keyboard shortcuts,
  context menu, and the commands *Open card board*, *Create card* and *Go to card…*.
- Interface in English and Brazilian Portuguese, following Obsidian's language.
- **CLI** (`oprojects`): `add`, `list`, `board`, `show`, `comment`, `move`, `edit`, `rm`, `open`, `init`, `config`,
  with stable `--json` output and documented exit codes.
- **Core** (`@oprojects/core`): card model, YAML frontmatter, fractional ranking, filters and `CardService` over a
  `Storage` interface, shared by the plugin and the CLI and ready for an MCP server.
- Live updates: changes made outside the board (CLI, sync, hand edits) appear on the open board.
- Unit tests, a browser UI test and an end-to-end test inside the real Obsidian.

[Unreleased]: https://github.com/GustavoEklund/obsidian-projects/compare/0.5.0...HEAD
[0.5.0]: https://github.com/GustavoEklund/obsidian-projects/compare/0.4.0...0.5.0
[0.4.0]: https://github.com/GustavoEklund/obsidian-projects/compare/0.3.0...0.4.0
[0.3.0]: https://github.com/GustavoEklund/obsidian-projects/compare/0.2.0...0.3.0
[0.2.0]: https://github.com/GustavoEklund/obsidian-projects/compare/0.1.0...0.2.0
[0.1.0]: https://github.com/GustavoEklund/obsidian-projects/releases/tag/0.1.0
