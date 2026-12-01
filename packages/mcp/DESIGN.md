# The MCP server: design

`oprojects-mcp` lets an AI agent (Claude Code, Claude Desktop, Cursor, any MCP client) read and edit the cards of a
vault. It is a Rust program that reads and writes the same notes as the plugin and the CLI.

## Why Rust

The server is a long-lived process that every agent session starts, and the goal is to be fast and small. Measured on the
same 10-tool server, with the official SDK of each language (`scripts` and numbers in the commit history):

| | Memory (RSS) | Start to `initialize` | Program |
| --- | --- | --- | --- |
| Rust, `rmcp` | **3.6 MB** | **18 ms** | 1.9 MB binary |
| TypeScript, hand-written protocol | 44 MB | 81 ms | 3 KB of JS, plus Node |
| TypeScript, official SDK v2 | 66 MB | 243 ms | 396 KB of JS, plus Node |

An idle Node.js process alone is 42 MB, and no Node flag lowers it, so the gap cannot be closed in TypeScript.

## The price, and how it is paid

The card logic now exists twice. To keep the two from drifting apart:

- **`packages/core` (TypeScript) stays the reference implementation.** The Rust crate is a port, never the other way round.
- **A conformance corpus.** `scripts/conformance/*.fixture.ts` generate `packages/mcp/tests/fixtures/*.json` from the
  TypeScript core: inputs and the output the reference produced. The Rust tests replay every case. `npm run
  conformance:check` runs in CI and fails when a committed fixture differs from what the generators produce, so a change
  in the TypeScript behavior cannot land without the corpus (and therefore the Rust tests) being updated.
- **The same version.** `Cargo.toml` and `Cargo.lock` carry the repository's single version, bumped by `npm run release`.
- **Round trips in both directions.** A note written by Rust must be read by TypeScript to the same card, and the reverse.

## What a card edit must preserve

A user may have added keys, YAML comments and prose by hand. Editing a card changes only the keys it touches and leaves
every other byte of the note alone, exactly as the TypeScript core does. Comments live in the `## Comments` section as
Obsidian callouts, and editing a description never touches them.

## Reading the vault: an in-memory index

Parsing every note on every call is too slow for an agent (a full scan of 2,000 notes costs hundreds of milliseconds of
CPU), and `stat`-ing every file per call is too slow as well. So the server keeps an index of the cards in memory:

- Built once, in the background, so `initialize` is never delayed.
- Kept current by file-system events (`notify`), debounced, plus a periodic reconciliation that catches what events miss.
- Strings are copied out of the note text, so a card never keeps its whole note alive.
- `get_card` and every write read the file itself: single-card operations are always fresh, whatever the index says.

### Platform notes

- macOS reports a deleted or renamed folder as one event, with none for the notes inside it, so a folder-level event
  triggers a rescan (hidden temporary files, which every atomic write makes, do not).
- On Windows the watch of a cards folder that was deleted and made again sometimes misses the notes written next. The
  server looks at the folder once a second, rebuilds its watcher when the folder goes away, and the periodic
  reconciliation (every 60 seconds) heals whatever is still missed.

## Projects

A board holds one or more projects (`board.projects` in the plugin's `data.json`, which every program reads). A project is
a key (`WEB`), a name and, optionally, an emoji, a colour, a pattern and a folder; the colour and the pattern are for the
plugin, which draws them, and the server only keeps them. A card belongs to the project its key starts with (`WEB-12` is a
card of `WEB`), so no note says which project it is in and a board with several projects needs no migration of its cards.
An old `data.json` that has `prefix` and no `projects` reads as one project named after the key.

- **Keys.** Numbers are per project. A bare `12` means the card of the only project while the board has one; with several it
  could be a card of any of them, so it is refused with a message that says to write the key, and `create_card` asks which
  project (`project`, a key or a name) instead of guessing. `list_cards` takes `project` too, and `board_summary` counts the
  cards of each project. The server's instructions list the projects and say all this once, at the start.
- **Folders.** `board.folder` is the default folder, for every project that has none of its own (`project.folder`, for a
  project that lives elsewhere, such as a repository linked into the vault). A card is created in its project's folder and
  `get` looks there first, then everywhere. The index follows every folder the board uses with one watcher: each folder is
  attached, lost and found again on its own, a folder that does not exist yet is waited for one level up, and a folder
  inside another one is not listed twice (listing is recursive). The default folder always counts, even when no project uses
  it, so cards that stay there keep showing up.
- **No hot reload.** The configuration is read once, when the server starts. A project added in Obsidian is not known to a
  server that is already running: restart it (the agent's session) to see it. This is the same as for the columns.
- **Moving a card to another project** would mean a new key, and with it every `parent:` and `[[link]]` that names the old one.
  It is not offered; create the card in the other project and delete the first.

## Writing

Writes are atomic (temp file and rename), queued per file so two writes to one note never interleave, and refuse to
overwrite frontmatter they cannot parse. Deleting a card moves its note to the vault's `.trash`. New cards take the next
free number and retry if another writer (the plugin, the CLI) took it first.

## Transports

### stdio (default)

The client starts the server and talks to it over stdin and stdout; nothing to configure beyond the command
(`claude mcp add obsidian-projects -- oprojects-mcp --vault <path>`). One process per client.

### HTTP (`--http`)

One shared server for several clients: `oprojects-mcp --http --token-file ~/.config/oprojects-mcp.token --vault <path>`.
The implementation is `src/http.rs` (the server) and `src/token.rs` (the secret): the Streamable HTTP service of `rmcp`
driven by `hyper` directly, with no web framework.

- **Local only.** It binds to `127.0.0.1`. There is no `--host` flag on purpose: exposing the server to a network is a
  different threat model (TLS, accounts) that this does not try to be.
- **A bearer token is required.** Reachable is not allowed: every program of the user can reach a loopback port. The token is
  given (`--token`, `$OPROJECTS_MCP_TOKEN`), kept in a file (`--token-file`, created with mode 0600 and reused on the next
  start), or generated for the run (32 random bytes as hex, printed once on stderr with the exact `claude mcp add` command). A
  given token is never printed back. It must have at least 16 visible ASCII characters. It is compared in constant time, and
  the request pipeline checks it right after the path, before the protocol layer sees anything else about the request.
- **DNS rebinding.** The protocol layer refuses a `Host` that is not a loopback name and any browser `Origin` other than this
  server's own two (`http://127.0.0.1:<port>`, `http://localhost:<port>`); listing the origins also turns the check on, since an
  empty list would turn it off.
- **Stateless.** Every request is complete in itself, the server keeps no session, answers with plain JSON and builds a fresh
  handler per request (cheap: the board and the tool router are shared). A restart loses nothing and an idle client costs no
  memory.
- **Bounded.** Request bodies up to 1 MiB (`413` above), 64 simultaneous connections (the next ones get `503` with
  `Retry-After`), a 30 s deadline for a connection to send its headers (this also closes idle keep-alive connections and cuts
  off a client that dribbles bytes), a 60 s deadline for a request (`408`), and a 5 s grace period at shutdown. Ctrl-C and
  SIGTERM stop the server gracefully.
- **Quiet.** stdout carries nothing. stderr tells where it listens and how to connect, never the token of a user and never a
  request body.

Measured with the release build (2.92 MB; the same binary without the HTTP code was 2.31 MB), a vault of 12 cards and then of
2,000, an idle server after one request and again after 500 requests:

| | 12 cards | 2,000 cards |
| --- | --- | --- |
| stdio, idle / after 500 calls | 4.7 / 4.7 MB | 10.6 / 10.8 MB |
| HTTP, idle / after 500 requests | 4.8 / 4.9 MB | 10.7 / 10.8 MB |
| `initialize` over stdio | 2 ms | 7 ms |

Serving HTTP adds about 0.6 MB to the binary and nothing measurable to the memory in use: the difference between the modes is
the index, not the transport. The tests (`tests/http.rs` in process, `scripts/mcp-tests/http.test.ts` against the binary with
`fetch` and the official SDK client) hold the budgets: at most 8 MB idle, and at most 3 MB of growth over 500 requests.

## Following the cards an agent takes

An agent that took a card should hear about it when a person comments or edits, while it is busy or while it waits. The
pieces, in `src/activity.rs`, `src/watch.rs` and `src/channel.rs`:

- **`activity`** is pure: it compares two states of one card (comments, the column, the fields, the description; never
  the rank, `updated` or the derived checklist), words the result as one line, and says whether a write *took* the card
  (left the first column, came back from done, or assigned it to the agent).
- **`Watcher`** keeps, for each followed card, the state the agent last heard about, and reads the note twice a second. It
  reports a change once the note has stayed the same for the settle time, comparing the last reported state with the end
  of the burst: the plugin saves while a person types, so this makes one line out of forty saves and none out of an edit
  that was undone. It is given the time, so its tests run without waiting.
- **Polling, not events.** A few notes read twice a second cost nothing, and a poll has none of the platform quirks of a
  file-system watcher (see above). The index is not involved: it exists to answer many reads quickly.
- **`oprojects-mcp watch`** is the `Watcher` on stdout, one line per update, ending when nothing is left to follow. It is
  built for the `Monitor` tool of Claude Code, which turns each line into a notification (this reaches a busy session and
  wakes an idle one) and ends with the session, so the command *is* the subscription and nothing is stored. It lives in
  this binary and not in `oprojects` because the corpus pins that command line's help text to the TypeScript one, and the
  agent already has this binary. It has no TypeScript reference: the Rust tests are all its proof (`tests/watch.rs` over an
  in-memory vault with a fake clock, `tests/watch_process.rs` on the real binary).
- **`--updates channel`** puts a `Watcher` inside the server, started by the tools that take a card, and sends each update
  as a `notifications/claude/channel` message from a task that polls it. The capability is declared as experimental
  `claude/channel`. Claude Code accepts it only for a server started with `--dangerously-load-development-channels`, which
  an organization may forbid, and drops what it does not listen to without a word: so it is off by default and the
  default (`watch`) needs nothing from the client but the `Monitor` tool. It is stdio only: the HTTP server is stateless
  and has no session to push to.
- **What is not solved.** A note does not say who wrote a field, so a change the agent made itself comes back to it (the
  agent's own comments are filtered by author). Telling them apart would take a second record next to the note, which this
  does not add; the instructions tell the agent to ignore the echo.

## Safety

`--read-only` removes every write tool. Writes never touch anything outside the vault's cards folders. The server makes no
network requests of its own. `watch` only reads notes and writes to stdout.

## Tools

`list_cards`, `get_card`, `create_card`, `update_card`, `move_card`, `delete_card`, `add_comment`, `edit_comment`,
`delete_comment`, `board_summary`. Results are compact text, one line per card in lists, with a default `limit`, because
what the agent reads costs context.

## The command line (`oprojects`)

The same crate holds a second program, the `oprojects` command line, which replaced the Node one in `packages/cli`. It
uses everything above (the service, the storage, the dates, the board configuration) and adds the part that is about a
terminal: `src/cli/`.

- **`parse.rs`** is a port of Node's `util.parseArgs` in strict mode, because that is what the TypeScript command line
  uses and its rules are not those of most libraries: an option's value is the next argument even when it starts with a
  dash (and is then refused as ambiguous), `-sdoing` is `-s doing`, `-abc` is three flags. Reading the arguments the same
  way is what makes every old command line keep its meaning.
- **`render.rs`** draws the table, the board and one card. It counts characters, not what a terminal shows.
- **`commands.rs`** is one function per command, in the order the TypeScript checked things, so that a command line with
  two mistakes reports the same one.
- **`json.rs`** writes `--json` the way `JSON.stringify(value, null, 2)` does (a whole number is `3`, not `3.0`).
- **`Io`** is everything the program talks to: the terminal (colors, width), the environment, standard input, the clock, the
  system opener. `cli::run(args, &mut io)` returns the exit code, so the corpus replays every command line in the test
  process and `src/bin/oprojects.rs` only connects it to the real thing.

It is proved the same way as the rest: `scripts/conformance/cli.fixture.ts` runs the TypeScript command line on real
temporary vaults (more than 2,300 invocations: every command, every option, usage mistakes, colors, widths, standard input,
random sequences) and records the exit code, both outputs and every file in the vault at the end; `tests/cli_conformance.rs`
replays them. `tests/cli_process.rs` runs the real binary for what only a process shows (terminal detection, a closed pipe,
the time zone). A mutation run over the corpus (change one detail of the renderer or a command, run the replay) is how its
blind spots were found; repeat it when the command line changes.

Known differences from the Node version, all in places where the Node one depended on its runtime: the text of the
messages that `parseArgs` writes for an unknown option or a missing value (the Rust one has the same words but closes the
quote that Node leaves open), a comment time that is not an ISO timestamp (shown blank, where Node's legacy date parser
reads it), and the time zone offset, which is the current one rather than the one in force at the date shown.
