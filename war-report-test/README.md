# War Report test build 1.9.1-beta.9

Isolated Torn-only build of iSatomi’s War Payout Calculator. Use the matching test userscript and refresh the saved war after upgrading. Existing credit receipts and saved draws are unchanged. The project’s stable and Greasy Fork releases remain separate.

## Verified counts

After upgrading, refresh counts once on any previously saved war. A live war shows provisional totals. The preview separates unresolved incoming results from confirmed losses. After the war, refresh to check both factions before drawing, exporting completed payouts or locking new credits. Existing draw history and locked credit receipts keep their original values.

A paid hit requires a positive, uninterrupted ranked Attacked, Mugged or Hospitalized result against the other faction inside the war window. Outgoing hits must match each attacker’s final count and exact respect. A confirmed enemy scoring win credits our defender with a loss, even when the attacker is hidden. Our own failed attacks and successful defenses do not count as giveaway losses. Ranked Special and Arrested results against our members qualify only when all candidates together close both the opponent’s exact respect gap and attack count. The reader also checks for delayed finishes and duplicate pages. The loss-only preset gives each verified loss one entry.

## Optional faction score target

In Payouts, enable Faction score cutoff, enter the faction's cumulative score (not the lead, chain ordinal or decaying win target), and load evidence for the finished war. Exact recorded respect accumulates from scoring attacks without recomputing chain modifiers. The hit reaching/crossing the target remains payable. Verified hits in later seconds are withheld and listed by member, attack ID, score, and TCT. Ambiguous same-second hits are kept payable for review. Verified late boundary events require sufficient timing separation. Chain and score exclusions are a union. Unknown scoring templates, incomplete or conflicting logs and report mismatches block deductions rather than guessing. CSV and styled payout sheets include cutoff details. Hit Audit distinguishes unranked attacks already unpaid.

Live previews can be exported for planning. Drawing winners, exporting completed payouts and locking new credits require both sides to match.

## New: approved supply reimbursements and global rounding

In Payouts → Faction Costs → Player supply reimbursements, enable approved personal purchases, choose a player from the loaded war, category (FHC, Energy can, Points refill, Xanax or Other), quantity and actual paid unit cost. An optional receipt reference distinguishes repeated purchases. Enter only purchases made with the member’s own money and authorized for this war. Do not double count faction-supplied or already reimbursed expenses. Entries are kept in the open draft for the same war, and reset when selecting another war or changing the connection. Review the totals before locking; no payment or purchase is made automatically. Draft CSV includes receipt references; public PNG and forum HTML show member reimbursement totals and categories without receipt references.

Global payout rounding, in Payouts → Player rates, has Off / Down to $100,000 / Up to $100,000. It applies once to each member’s aggregate earned war pay before exact reimbursements, not the hit rate or the receipt itself. Both automatic budget modes account for rounding and the reserved supply reimbursements. If a manual combination overspends, the draft shows a funding shortfall and cannot be locked. Use Actual proceeds and loaded member counts for these options.

Enable Itemize additional proceeds to sum actual cache sales, the opponent payment, opponent supply reimbursements and other proceeds. This replaces (not adds to) the manual total. Cache-based percentage cuts still use cache sales only. When disabled, legacy manual total input behaves as before.

The no-chain 0/null API rollover is normalized consistently across duplicate page comparison; actual conflicting attack data is still rejected. Physical Torn PDA and real transactions have not been tested.

## Source

Extract the source ZIP in this directory and run the following commands with Node.js 24.

    node tools/build-war-payout-calculator.cjs
    node --check Torn_War_Payout_Calculator.user.js
    node --test test/*.test.cjs
