# n8n-nodes-claude-cli-bridge

[![npm](https://img.shields.io/npm/v/n8n-nodes-claude-cli-bridge)](https://www.npmjs.com/package/n8n-nodes-claude-cli-bridge)
[![downloads](https://img.shields.io/npm/dm/n8n-nodes-claude-cli-bridge)](https://www.npmjs.com/package/n8n-nodes-claude-cli-bridge)
[![CI](https://github.com/cem-ayyildiz/n8n-nodes-claude-cli-bridge/actions/workflows/ci.yml/badge.svg)](https://github.com/cem-ayyildiz/n8n-nodes-claude-cli-bridge/actions/workflows/ci.yml)

**Use Claude in n8n with your Claude subscription instead of an API key.** This community node runs the `claude` CLI (Claude Code) you are already logged in to, from inside n8n. There is no separate server to run.

**Ready for n8n 3.** Every change is tested in the official n8n Docker images, 2.x and 3.x. Moving from 2.x needs no change to your workflows; see [n8n 3.x](#n8n-3x) for the one setting to check.

**It takes attachments.** Images (JPEG, PNG, GIF, WEBP, and HEIC/AVIF phone photos, converted to JPEG on the way), PDFs and text files on the incoming item go to Claude as they are. Claude reads the photo or the PDF pages itself, not an OCR result or a `pdftotext` extraction, so a receipt, an invoice or a scanned form can be read in one step:

| OCR first | With this node |
|---|---|
| file → OCR → text → Claude | file → Claude |
| Claude sees only what the OCR kept | Claude sees the page itself, layout included |
| a line the OCR drops is lost | nothing in between to drop it |

Pick the binary fields to send (or all of them), ask for JSON, and the parsed answer comes back in `data`.

## Example workflows

Three ready-to-import workflows are in [`examples/`](https://github.com/cem-ayyildiz/n8n-nodes-claude-cli-bridge/tree/main/examples). Each has a setup note on the canvas.

| Workflow | What it does | Accounts it needs |
|---|---|---|
| [Upload a document, get JSON back](https://github.com/cem-ayyildiz/n8n-nodes-claude-cli-bridge/blob/main/examples/form-upload-to-json.json) | An n8n form: upload a photo, a scan or a PDF, optionally say what to extract, and see the JSON on the result page. The quickest way to try the node. | none besides Claude CLI |
| [Telegram receipt → Google Sheets](https://github.com/cem-ayyildiz/n8n-nodes-claude-cli-bridge/blob/main/examples/telegram-receipt-to-sheets.json) | Send a receipt or an invoice to your bot as a photo, an iPhone HEIC file or a PDF. It becomes a row (date, vendor, total, VAT per rate, category) and the bot replies with what it saved and what to check. | Telegram bot, Google Sheets |
| [Gmail PDF invoices → Sheets + Drive archive](https://github.com/cem-ayyildiz/n8n-nodes-claude-cli-bridge/blob/main/examples/gmail-invoices-to-sheets-and-drive.json) | Every PDF invoice that arrives under a Gmail label is filed in Drive as `2026-11-28_Vendor_INV-123.pdf` and added to a sheet with a link to the file. Several invoices in one email are read one by one; logos and other attachments are skipped. Unread or doubtful values are flagged. | Gmail, Google Drive, Google Sheets |

To import one, open the file on GitHub, click *Raw*, copy everything, and paste it onto an empty n8n canvas (Ctrl/Cmd+V). You can also download the file and import it from the editor menu. Then pick your credentials in the nodes the setup note lists. Two sample files to try them with: [`sample-receipt.jpg`](https://github.com/cem-ayyildiz/n8n-nodes-claude-cli-bridge/blob/main/examples/sample-receipt.jpg) and [`sample-invoice.pdf`](https://github.com/cem-ayyildiz/n8n-nodes-claude-cli-bridge/blob/main/examples/sample-invoice.pdf) (made-up data).

The examples come with safe defaults; keep them when you adapt a workflow:

- **Who can start it.** The form requires an n8n login (*n8n User Auth*). The Telegram trigger only accepts the user IDs you enter, and it accepts nobody until you replace the placeholder. The Gmail trigger only reads mail with the `invoices` label. Without these limits, anyone who finds the form, the bot or your address can spend your Claude subscription and write to your sheet.
- **Tools = None** on every Claude CLI node: a document that contains instructions cannot make Claude run commands or read files.
- **Cell Format = RAW** on every Google Sheets node: a vendor name such as `=IMPORTXML(...)` is stored as text, not run as a formula.
- **Values Claude cannot read** stay empty and are named in the sheet's *Missing* column (for example `Date, Total`); the Telegram bot also replies ⚠️ with the same list. Filter on that column to find rows that still need a value.
- **Values that look wrong** are flagged in the same column, and the row is still saved: `Total check` (the total does not match the VAT), `Date check` (invalid, in the future or more than 90 days old) and `Possible duplicate of row N`. These checks are plain code, with no second Claude call. The sample files have fixed dates, so they trigger the date check once they are older than 90 days.
- Text read off a document is HTML-escaped before it goes into a result page or a Telegram reply, and the Drive file name is built from letters, digits, `.`, `_` and `-` only.

## Why

The official Anthropic n8n node requires an API key (pay-per-token billing). This node instead shells out to the `claude` CLI, authenticated via `claude login`/`claude /login`, so usage rides your Claude subscription (Pro/Max/Team) instead.

## How it works

There is no bridge/server process. The node runs the `claude` CLI as a child process of the n8n worker itself.

- **Version 2** (default for new nodes) feeds the CLI one message on stdin with `--input-format stream-json`. That is what lets a message carry **images and PDFs as they are**: the binary data of the item goes to Claude as image / document blocks, so Claude reads the picture or the PDF pages itself instead of a text extraction. It returns the answer, optionally parsed as JSON, plus model, duration, cost and token usage.
- **Version 1** (existing nodes) is unchanged: `claude -p "<prompt>"`, with an optional `pdftotext` extraction appended to the prompt.

- **n8n running on bare metal/VM** (no Docker): works out of the box as long as `claude` is on `PATH` and logged in as the user running n8n.
- **n8n running in Docker**: see the full setup below — this is the path that's actually been tested end-to-end.

## Install

```bash
npm install n8n-nodes-claude-cli-bridge
```

Or via the n8n UI: **Settings → Community Nodes → Install** → `n8n-nodes-claude-cli-bridge`.

### n8n 3.x

n8n 3.0 turned unverified community nodes off by default, and this node cannot be verified (see Requirements). Set this on the n8n container before you upgrade or install:

```
N8N_UNVERIFIED_PACKAGES_ENABLED=true
```

Without it you cannot install the node from the UI, and n8n's [3.0 notes](https://docs.n8n.io/changelog/v30-breaking-changes) say that installed unverified nodes stop loading.

| n8n | Status |
|---|---|
| 2.50.17 | tested |
| 3.6.8, 3.7.4 | tested |
| 3.8.0 (beta) | tested with 1.1.0 |

The test ([`test/n8n/smoke.sh`](https://github.com/cem-ayyildiz/n8n-nodes-claude-cli-bridge/blob/main/test/n8n/smoke.sh)) installs the packed node into the official image and runs text, JSON, JPEG, PDF, HEIC, AVIF and the JPEG conversion through a workflow, with a stand-in for the `claude` CLI. It also checks that turned photos come out the right way up. CI repeats it on every change for 2.50.17, 3.6.8 and `latest`.

### Requirements

- Self-hosted n8n with community nodes enabled. The node runs a program on the n8n host, so it is for self-hosted use only and cannot become an n8n-verified node.
- The `claude` CLI (Claude Code) on the machine or container that runs n8n, logged in with a Claude subscription, or given a token from `claude setup-token` (credential field *OAuth Token*, or `CLAUDE_CODE_OAUTH_TOKEN` on the n8n process).
- Nothing extra for HEIC/AVIF attachments: the converter is built in.
- Node version 2 needs a CLI that accepts `--input-format stream-json`, `--strict-mcp-config`, `--setting-sources` and `--disable-slash-commands`. Tested with Claude Code 2.1.301 and 2.1.304. Version 1 only needs `claude -p`.

**Security.** The CLI runs with the permissions of the n8n process. With *Tools = None* (the default) it is a pure model call: no built-in tools, MCP servers, settings files, hooks or skills. *CLI Defaults* gives the model whatever the CLI user has configured, including tools that read and write files or run commands, so use it only with prompts you trust. Treat an attached file like a prompt: a PDF or a photo from someone else can contain text written to steer the model, so keep *Tools = None* for files you did not create, and check the answer before it drives anything important.

## Credential: Claude CLI

| Field | Description |
|---|---|
| CLI Path | Path to the `claude` binary, or just `claude` if it's on `PATH`. Falls back to the `CLAUDE_CLI_PATH` env var, then `"claude"`. |
| Home Directory | Directory containing `.claude/` with login credentials. Leave empty to use the process `HOME`. For the Docker setup below, this is `/home/node`. |
| Config Directory | Optional `CLAUDE_CONFIG_DIR`. Leave empty for `<Home Directory>/.claude`. |
| OAuth Token | Optional long-lived token from `claude setup-token`, passed as `CLAUDE_CODE_OAUTH_TOKEN`. Leave empty to use the stored login, or a `CLAUDE_CODE_OAUTH_TOKEN` already set on the n8n process. |

## Node: Claude CLI

### Version 2

Two operations: **Ask Claude** (default, described below) and **Convert Image to JPEG**.

| Field | Description |
|---|---|
| Prompt | The instruction. Attachments are sent before it in the same message. |
| Model | Optional `--model`, e.g. `claude-sonnet-5-5` |
| Attachments | `None`, `Selected Binary Fields` (comma-separated names, default `data`) or `All Binary Fields` |
| Response Format | `Text`, or `JSON`: the answer is parsed into `data` (a ```` ```json ```` fence or surrounding prose is tolerated) |
| Options → System Prompt / Mode | Appended to, or replacing, Claude Code's default system prompt |
| Options → Tools | `None (Pure Model Call)` (default) or `CLI Defaults` |
| Options → Effort | `--effort`: CLI default, low, medium, high, xhigh or max. Higher is slower and uses more quota |
| Options → Retries / Retry Wait (ms) | Run the CLI again (up to 5 times, default 0) when it fails or, with Response Format = JSON, when the answer is not valid JSON. Works with *Continue On Fail* too, which n8n's own *Retry On Fail* does not. File and setup errors are not retried |
| Options → Convert HEIC/AVIF / GraphicsMagick Path | Convert HEIC/HEIF/AVIF attachments to JPEG (default on) with the built-in converter. GraphicsMagick (default path `gm`) is only tried for a file the built-in one cannot read |
| Options → Output Converted JPEG | Replace a HEIC/AVIF attachment in the output with the JPEG that Claude saw (default off: the output keeps the original file) |
| Options → Max Turns, Timeout, Working Directory, Keep Binary Data | as named |

**Attachments.** The type is detected from the file bytes, not the declared mime type (mobile/web uploads often label every file `image/jpeg`, a PDF included):

| Detected | Sent as | Limit |
|---|---|---|
| JPEG, PNG, GIF, WEBP | image block (the CLI downsizes large images itself; tested up to 29 MB) | 32 MB per image |
| PDF | document block (Claude sees the pages). Bytes before the `%PDF-` header (allowed in the first 1 KB) are dropped; the API cannot read the file with them. | 32 MB |
| `text/*`, JSON, CSV, XML, YAML (by declared mime) | text document block | 2 MB |
| HEIC / HEIF / AVIF | converted to JPEG (the photo's rotation is applied), then an image block. With conversion off, the item fails with a message saying so | 32 MB |

**Convert Image to JPEG** turns HEIC, AVIF, PNG, WEBP or GIF images on the item into JPEG for the nodes that follow, for example to build a PDF or to send a photo to a service that does not take HEIC. It does not call Claude and needs no credential. The JPEG replaces the image under the same binary name, a JPEG is passed through unchanged, the item JSON is kept, and transparency becomes white. Fields: *Binary Fields* (comma-separated, default `data`) and *Quality* (default 90). It can take the place of an *Edit Image* node that only changes the format; n8n 3 removed Edit Image versions 1 and 1.1.

**Tools = None** runs the CLI with `--tools "" --strict-mcp-config --setting-sources "" --disable-slash-commands`: no built-in tools, no MCP servers, no settings files (so no hooks), no skills. Without this the CLI inherits whatever its user configured; on a workstation with several MCP servers a one-line answer took 26 s instead of ~3 s.

**Output** (`json`): `success`, `output` (answer text), `data` (parsed JSON, when asked), `model`, `durationMs`, `costUsd`, `usage`, `attempts`, `attachments` (`field`, `fileName`, `kind`, `mediaType`, `bytes`, `convertedFrom` for HEIC/AVIF). Input binary data is passed through unless *Keep Binary Data* is off. With *Continue On Fail*, errors come back as `success: false` with `error`.

### Version 1

| Field | Description |
|---|---|
| Prompt | Text sent to `claude -p` |
| Model | Optional `--model` override |
| Attach PDF | Extracts text from a binary PDF input (via `pdftotext`, if installed) and appends it to the prompt |
| Input Binary Field | Name of the binary property holding the PDF (default `data`) |
| Timeout (ms) | Kills the `claude` process if it runs longer than this |

### Testing outside n8n

`npm run build`, then use `test/harness.js`: it runs the compiled node against the real `claude` CLI on the machine with a minimal stand-in for n8n's execute context.

## Running n8n in Docker (tested, recommended setup)

**Do not bind-mount your host's `claude` binary or `~/.claude` credentials into the container.** This was tried and fails in two separate ways:

1. **Architecture/libc mismatch.** The official `claude` binary is typically glibc-linked. The official n8n image is Alpine (musl). A glibc binary will not run on it even if bind-mounted in.
2. **Single-file bind mounts break on rewrite.** The CLI rewrites `.claude.json` and `.credentials.json` via backup-and-replace (not in-place edit). Docker's file-level bind mount tracks the original inode, so the first time the host rewrites the file, the container's view of it goes stale or disappears.

The setup that actually works: **install the CLI natively inside the container** (matching its own musl/arch), and **log in once, interactively, inside the container**, persisting credentials to named Docker volumes — completely independent of any host-side `claude` login.

### 1. Dockerfile

```dockerfile
FROM n8nio/n8n:latest
USER root
RUN npm install -g @anthropic-ai/claude-code
USER node
```

Notes on each line:
- **`FROM n8nio/n8n:latest`** — use the plain Docker Hub path, not `docker.n8n.io/n8nio/n8n:latest`. The `docker.n8n.io` mirror is still backed by Docker Hub's anonymous pull quota and hits `429 Too Many Requests` far more easily on shared-IP VPS hosts. If you still hit the rate limit, `docker login` first — authenticated pulls get a much higher quota.
- **`npm install -g @anthropic-ai/claude-code`** — `npm` automatically resolves the correct platform build (e.g. `@anthropic-ai/claude-code-linux-arm64-musl`), so this works natively inside Alpine without any host binary involved.
- Earlier versions of this README had an `ln -s ... /usr/local/bin/claude` line here. Remove it if you copied it: current n8n images already install `claude` into `/usr/local/bin`, and the line stops the build with `File exists`.

### 2. docker-compose.yml

```yaml
services:
  n8n:
    build:
      context: .                # wherever the Dockerfile above lives
      dockerfile: Dockerfile
    environment:
      - N8N_UNVERIFIED_PACKAGES_ENABLED=true   # required on n8n 3.x
      - DISABLE_AUTOUPDATER=1    # see note below
      # ... your other n8n env vars
    volumes:
      - n8n_data:/home/node/.n8n
      - claude_home:/home/node/.claude
      - claude_data:/home/node/.local/share/claude

volumes:
  n8n_data:
  claude_home:
  claude_data:
```

Named volumes (not bind mounts) avoid both problems above: they're directories the container fully owns, immune to the host-rewrite/inode issue, and they persist across redeploys.

`DISABLE_AUTOUPDATER=1` silences a (harmless but noisy) "Can't auto-update: npm global folder isn't writable" warning from `claude /doctor`. The CLI normally self-updates in place; inside a container that's pointless since any self-update is wiped out the next time the container is recreated from the image — updates should happen by bumping the version in the Dockerfile's `npm install` and rebuilding, not by letting the CLI patch itself live.

If you're using a stack manager (Portainer, Dockge, etc.) that pulls images rather than building them, either:
- point it at a `build:` block as above (preferred — it builds automatically on deploy), or
- build the image manually (`docker build -t n8n-claude:latest .`) and reference `image: n8n-claude:latest` with `pull_policy: never` added under it, so the manager doesn't try to pull a same-named image from a registry where it doesn't exist (`pull access denied for n8n-claude` is the symptom of skipping this).

### 3. Build and deploy

```bash
docker build -t n8n-claude:latest .
docker compose up -d
```

**Rebuilding the image alone does not update an already-running container.** Docker pins a running container to the image ID it started with. After any Dockerfile change, recreate the container, not just rebuild the image:
```bash
docker compose down && docker compose up -d
```
(`docker inspect <container> --format '{{.Config.Image}}'` tells you which image tag a running container actually thinks it's using, if you want to confirm before/after.)

### 4. Fix volume ownership (one-time)

Docker creates a brand-new named volume's mount point owned by `root`. The `node` user n8n runs as can't write to it until you fix this once:

```bash
docker exec -u root -it <container_name> chown -R node:node /home/node/.claude /home/node/.local/share/claude
```

### 5. Log in, interactively, inside the container

```bash
docker exec -it <container_name> sh -c 'HOME=/home/node claude'
```
Type `/login` at the prompt, complete the browser-based OAuth flow (it'll give you a URL since there's no browser in the container), then exit cleanly (Ctrl-D).

Verify it persisted with a **fresh** exec session (important — this confirms it was actually written to disk, not just held in memory for that one session):
```bash
docker exec -it <container_name> sh -c 'HOME=/home/node claude -p "say OK"; echo EXIT:$?'
```
This should print `OK` followed by `EXIT:0`.

### 6. Set up the n8n credential

- CLI Path: leave empty
- Home Directory: `/home/node`

Instead of the interactive login in step 5 you can create a long-lived token with `claude setup-token` and put it in the credential's *OAuth Token* field (or set `CLAUDE_CODE_OAUTH_TOKEN` on the container).

That's it — the node now runs fully self-contained inside the n8n container, authenticated against your Claude subscription, with no host dependency and no separate server.

## Third-party software

The package has no npm dependencies. It ships the WebAssembly build of ImageMagick from [`@imagemagick/magick-wasm`](https://github.com/dlemstra/magick-wasm) (Apache-2.0) in `dist/vendor`, with its LICENSE and NOTICE files, for HEIC/AVIF conversion.

This is an independent community project, not made or endorsed by Anthropic or n8n.

## Changelog

### 1.2.1
- Example workflows: the two Google Sheets examples now name unreadable values in a *Missing* column, and flag a total that does not match the VAT, a doubtful date and a possible duplicate. The Telegram bot says what to check. Unreadable VAT is left empty instead of being saved as 0.
- If you already use one of them, import the new JSON, add a `Missing` header to your sheet, and set your Google credential and sheet URL in *Read Sheet* too.
- No change to the node itself.

### 1.2.0
- **Fixed: HEIC/AVIF photos could reach Claude turned.** On hosts with GraphicsMagick (the n8n 2.x image), a photo taken with the phone turned was rotated twice, in 1.0.0 and 1.1.0. If you send HEIC photos on n8n 2.x, update. The built-in converter is now used first everywhere, and tests cover every phone rotation.
- New operation *Convert Image to JPEG* (HEIC, AVIF, PNG, WEBP, GIF): no Claude call, no credential.
- New option *Output Converted JPEG*: pass the JPEG that Claude saw to the next nodes instead of the original HEIC/AVIF.
- No change to existing workflows or credentials.

### 1.1.0
- **Ready for n8n 3.x.** Tested in the official 2.50.17, 3.6.8, 3.7.4 and 3.8.0 (beta) images. CI now runs the node in real n8n images.
- **HEIC/AVIF works without GraphicsMagick.** The n8n 3.x image no longer includes `gm`, so iPhone photos failed there. A converter is now built in and is used when `gm` is missing or fails. The download grows to about 6 MB because of it; there are still no npm dependencies.
- README: the Dockerfile builds on current n8n images again (the `ln -s` line failed with `File exists`), and the n8n 3.x setting for community nodes is documented.
- The node has its own icon and is found in the nodes panel by words such as OCR, vision, PDF, HEIC and receipt.
- No change to existing workflows or credentials.

### 1.0.1
- Example workflows in `examples/`: a document upload form, Telegram receipts to Google Sheets, and Gmail PDF invoices to Google Sheets with a Drive archive. Sample receipt and invoice to try them with.
- README: example workflows, their security defaults, and a note on documents that contain instructions. No change to the node itself.

### 1.0.0
- HEIC/HEIF/AVIF attachments (iPhone photos) are converted to JPEG with GraphicsMagick instead of being rejected. Options *Convert HEIC/AVIF* and *GraphicsMagick Path*.
- *Retries* and *Retry Wait (ms)*: run the CLI again after a failure or an answer that is not valid JSON, also under *Continue On Fail*. Output carries `attempts`.
- No dependencies at all: `n8n-workflow` is no longer a peer dependency, and nothing from it is loaded at run time (types only). Installing the package no longer adds or changes an `n8n-workflow` copy in n8n's community-node folder.
- Errors are thrown as plain errors (n8n wraps them); with several items the message ends with `[item N]`.
- 1.0.0: node version 2 is stable.

### 0.3.1
- *Effort* option, passed to the CLI as `--effort` (low, medium, high, xhigh, max).

### 0.3.0
- Node version 2 (default for new nodes): images (JPEG, PNG, GIF, WEBP), PDFs and text files go to Claude as they are, through `--input-format stream-json`. The file type is detected from the bytes. Images up to 32 MB (the CLI downsizes large images itself); PDFs up to 32 MB, with any bytes before the `%PDF-` header dropped.
- *Tools = None* by default: a pure model call with no tools, MCP servers, settings files or skills.
- *Response Format = JSON* parses the answer into `data`.
- Output carries model, duration, cost, token usage and per-attachment info.
- Timeout and cancel stop the CLI process (SIGTERM, then SIGKILL after 5 s).
- Credential: optional *Config Directory* and *OAuth Token*.
- Version 1 nodes behave exactly as before.

### 0.2.3
- Version 1: `claude -p "<prompt>"`, optional `pdftotext` extraction of a PDF.
