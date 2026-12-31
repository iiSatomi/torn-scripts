# War Report test build 1.9.1-beta.8

Isolated Torn-only build of iSatomi’s War Payout Calculator. Use the matching test userscript and refresh the saved war after upgrading. Existing credit receipts and saved draws are unchanged. The project’s stable and Greasy Fork releases remain separate.

## Verified counts

After upgrading, refresh counts once on any previously saved war. A live war shows provisional totals. The preview separates unresolved incoming results from confirmed losses. After the war, refresh to check both factions before drawing, exporting completed payouts or locking new credits. Existing draw history and locked credit receipts keep their original values.

A paid hit requires a positive, uninterrupted ranked Attacked, Mugged or Hospitalized result against the other faction inside the war window. Outgoing hits must match each attacker’s final count and exact respect. A confirmed enemy scoring win credits our defender with a loss, even when the attacker is hidden. Our own failed attacks and successful defenses do not count as giveaway losses. Ranked Special and Arrested results against our members qualify only when all candidates together close both the opponent’s exact respect gap and attack count. The reader also checks for delayed finishes and duplicate pages. The loss-only preset gives each verified loss one entry.

## Optional faction score target

In Payouts, enable Faction score cutoff, enter the faction's cumulative score (not the lead, chain ordinal or decaying win target), and load evidence for the finished war. Exact recorded respect accumulates from scoring attacks without recomputing chain modifiers. The hit reaching/crossing the target remains payable. Verified hits in later seconds are withheld and listed by member, attack ID, score, and TCT. Ambiguous same-second hits are kept payable for review. Verified late boundary events require sufficient timing separation. Chain and score exclusions are a union. Unknown scoring templates, incomplete or conflicting logs and report mismatches block deductions rather than guessing. CSV and styled payout sheets include cutoff details. Hit Audit distinguishes unranked attacks already unpaid.

Live previews can be exported for planning. Drawing winners, exporting completed payouts and locking new credits require both sides to match.

## Source

Extract the source ZIP in this directory and run the following commands with Node.js 24.

    node tools/build-war-payout-calculator.cjs
    node --check Torn_War_Payout_Calculator.user.js
    node --test test/*.test.cjs
