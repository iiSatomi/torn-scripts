# War Report pre-war test build — 1.9.1-beta.5

This is an isolated test build of the existing War Payout Calculator / War Report userscript, not a replacement for the stable main or Greasy Fork release. Install/update the matching test userscript only; keep just one instance enabled. The namespace is unchanged. No native Torn credit submissions were performed. Existing locked receipts are not automatically recalculated.

## Changes
- Recovered previously delivered cost and two-way automatic budget calculations; planning mode cannot show named payout totals or prepare credits.
- Handle chain `0`/`null` duplicates consistently ahead of the API change; missing and genuinely conflicting data remain review-only.
- Do not pay confirmed non-ranked successful attacks ending at the war's final second; ordinary enemy-only behavior otherwise unchanged. Refresh old cached counts for the upcoming war.
- Resolve a formerly live war's current scope before loading evidence.
- Re-open a previously zero-dollar, automatically skipped member when a reviewed amount becomes payable; retain manually skipped and credited receipts.
- Keep negative CSV numbers numeric and formula-like strings escaped. PDA clipboard feedback now requires observed completion and retires stale feedback.
- Escape smart quotes for PDA parsing.

## Validation
108 local Node tests passed, plus independent randomized calculation/raffle assertions and Chromium browser regressions at phone and desktop widths using synthetic APIs and mocked clipboard/share bridge. Verified actual PNG construction, expected/loaded budget modes, denied clipboard and stale clipboard completion. Physical PDA, live API data, Torn forum paste and real payments were not tested. The chain-goal exclusion refers to chain ordinals; it does not enforce a faction score target. Review counts and locked payout before manual crediting.
