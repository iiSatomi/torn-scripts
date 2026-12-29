# War Report pre-war test build — 1.9.1-beta.6

Isolated test build of the existing War Payout Calculator / War Report userscript; main and Greasy Fork remain unchanged. Install/update the matching test userscript only. Namespace retained; existing locked receipts are not recalculated automatically.

## Ranked eligibility
Hit pay requires a successful Attacked/Mugged/Hospitalized result, positive respect, the explicit ranked-war flag, and the selected faction attacking the selected opponent. Interrupted/zero-score wins, unranked, outside and unknown results are not payable hits. Failed/assist/defend categories remain separate and need matched war sides and the ranked flag. A bounded late completion may count only when final member counts and scores reconcile. Completed drafts must reconcile the official faction/member report before export or new credits; old caches require refresh. Live drafts are provisional.

## Optional faction score target
In Payouts, enable Faction score cutoff, enter the faction's cumulative score (not the lead, chain ordinal or decaying win target), and load evidence for the finished war. Exact recorded respect accumulates from scoring attacks; no recomputation of chain modifiers. The hit reaching/crossing the target remains payable. Verified hits in later seconds are withheld and listed by member, attack ID, score, and TCT. Ambiguous same-second hits are kept payable for review; verified late boundary events require sufficient timing separation. Chain and score exclusions are a union. Unknown scoring templates, incomplete or conflicting logs and report mismatches block deductions rather than guessing. CSV and styled payout sheets include cutoff details; Hit Audit distinguishes unranked attacks already unpaid.

## Validation
114 Node test entries passed (including 25 score-specific synthetic cases, strict API/report integration and legacy regressions), plus Chromium phone/desktop browser passes covering cutoff, ties, mismatch, combined rules, CSV, graphic and rich HTML exports. No real Torn credits, gameplay, physical PDA or real forum paste were performed. Refresh from the test link and review final counts before paying.
