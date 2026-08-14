# Credit Card Benefits Tracker

A single-file React artifact (`CreditCardBenefitsTracker.jsx`) for tracking the
recurring annual/monthly benefits across all your credit cards — built to be
shared between partners so you both always know which credits are still on the
table.

## What it does

- **Unlimited, dynamic cards.** Add from built-in templates (set a quantity to
  create several identical cards as independent checklists), or build a fully
  custom card. Every card is editable and deletable.
- **Real reset cadences.** Each benefit is monthly / quarterly / semi-annual /
  annual / or an info-only "perk". The punch-card grid shows the right number of
  boxes per cadence (a $20/mo credit = 12 boxes, a semi-annual credit = 2), the
  current period is highlighted, and a "used X/N" counter sits on every benefit.
- **Two views (segmented control):**
  - **To-Do** (default) — one iOS-Reminders-style list of everything claimable
    *right now*, across every card. Tap the circle to check it; checked items
    drop into a "Done this period" group showing who checked it and when.
  - **All Cards** — each card expands to its full punch-card grid.
- **Reset dates.** Per card, choose Calendar year (Jan 1) or Card anniversary
  (with a date). Annual benefits anchor to that cycle and show "renews [date]";
  anniversary cards with no date get a gentle nudge.
- **ROI hero panel.** A graphite "metal card" up top: available to claim now,
  captured this year, total annual potential, total annual fees, net, and a
  progress bar.
- **AI benefit research.** On a custom card, "Research benefits with AI" calls
  the Anthropic API (`claude-sonnet-4-6`, `max_tokens` 1000, no API key needed
  in-artifact) and asks for a JSON array of recurring credits, then populates
  the editable benefit list. AI results are flagged "verify".
- **Sharing via spaces.** On first open you create a space (random short code)
  or join one. All data is namespaced to the code, so each space is isolated.
  Partners join the same code to sync; anyone else who opens it gets a fresh
  private copy of the same templates.

## Technical notes

- **Persistence uses `window.storage`**, not `localStorage`. Space data (cards +
  check-offs) is stored with `shared: true` keyed by the space code; the active
  space code and the user's name use personal `shared: false` storage.
- **First render never blocks on storage.** The app renders instantly with
  seeded in-memory templates and hydrates in the background. Every storage read
  is wrapped in `try/catch` *and* raced against a ~1.5s timeout, with an overall
  safety fallback, so a slow or missing storage bridge can't hang the app.
- **Core Tailwind utilities only** — no arbitrary values. Exact values (overlay
  opacity, custom heights, accent tints, gradients) use inline `style`.
- Mobile-friendly: large tap targets, responsive layout, bottom-sheet modals.
- Icons via `lucide-react`; the component is the default export.

## Usage

Drop `CreditCardBenefitsTracker.jsx` into a React environment that provides the
artifact `window.storage` API (e.g. a Claude artifact). It default-exports the
component.

> Pre-loaded benefit amounts are current best-effort estimates — **card terms
> change, so verify with your issuer before relying on them.**

## MCP servers

This repo ships a project-scoped `.mcp.json` that registers the
[refero](https://refero.design) design MCP server over HTTP for Claude Code.

The `Authorization` header reads the token from the `REFERO_API_KEY`
environment variable instead of hardcoding it, so no secret is committed to
git. Export the token before launching Claude Code:

```bash
export REFERO_API_KEY="mcp-xxxxxxxxxxxxxxxx"
```

Equivalent one-off CLI registration (local scope, token inline):

```bash
claude mcp add --transport http refero https://api.refero.design/mcp \
  --header "Authorization: Bearer $REFERO_API_KEY"
```
