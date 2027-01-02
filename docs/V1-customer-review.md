# FixProof AI V1 · first-time customer review

Reviewed application master `d71123c5a3eef5d97bc640aa1f56459cb0722653` on January 1, 2027. The [local customer guide](v1-customer/index.html) and its five downloads are drafts for review. Extract the whole folder before opening the guide. No hosted service was exercised.

## What a new customer encounters

| Customer question | Finding | Local response |
| --- | --- | --- |
| Where do I start? | The README starts with installation commands. The pilot instructions assume an invitation, private access and disabled payments. Neither is a general customer guide. | Separate account setup from the first report walkthrough. Keep the invitation process specific to private users. |
| Can I see value before sharing files? | The empty dashboard already offers **Try a sample report**. Choosing it takes a second action to analyze. There was no companion walkthrough with expected results. | Show the 25% pass rate, two related locator failures, optional SSO skip and PDF export. |
| Which export should I choose? | The workspace accepts four formats. The README omits standalone HTML tables. A Playwright HTML folder or ZIP can be mistaken for a single report. | Provide five synthetic files with expected results, including a retry comparison, and explain supported exports and duplicate counts. |
| Will my results still be here tomorrow? | The workspace says there is no saved report history. Account access can suggest otherwise. | Prompt customers to keep originals and export before leaving. Distinguish local report handling from optional AI disclosure. |
| Why can’t I sign in, reset my password or use AI? | Recovery, registration, billing and AI depend on configuration and eligibility. Help is distributed across forms. | Explain single-use links, disabled access, spending limits and the appropriate support channel. |

## Pricing and publication checks

- **Pricing matches.** The approved introductory amounts in `database/customer-lifecycle-results.md` agree with `src/lib/billing/pricing.mjs`, `src/app/billing/page.tsx` and `PlanOptions.tsx`. Free is $0. Individual is USD $5.99 monthly or $59.99 annually. Twelve monthly payments total $71.88, a difference of $11.89 before applicable taxes. Historical sandbox amounts are excluded.
- **Resolve legal wording before publishing.** Standard `src/app/terms/page.tsx` and `src/app/privacy/page.tsx` explicitly mark the documents draft and ineffective. Terms §8 treats subscriptions as future, while Billing specifies auto-renewal, cancellation and case-by-case refunds. Privacy §9 leaves retention and deletion unsettled. Commercial version selection in `src/lib/legal/consent.ts` does not remove the draft language. Pilot-only terms are separate. Obtain approved effective documents and reconcile public statements before directing customers to consent or pay.
- **Avoid unsupported promises.** The README calls evidence “audit-ready.” The guide describes PDF export without assuring compliance. It gives no guaranteed AI volume, delivery time, refund or retention period. Confirm customer support routing, hosted email links, actual plan visibility and checkout totals before publication. The listed addresses match `src/lib/legal/config.ts`. No messages were sent.

## Evidence and reuse

The walkthrough follows `src/app/Workspace.tsx`, account and recovery forms, the password policy and the account menu. The three checkout examples come from `pilot-kit`. The Cucumber example comes from the automation fixture `tests/fixtures/fixproof-reports.ts`. The new standalone HTML file uses the synthetic checkout scenario. No pilot invitations or operational data are included.

Offline Chromium parsed all five downloads and the built-in sample with the parser functions extracted from that master revision. All expected counts matched. Navigation targets resolved and the guide fit 320 px and 1280 px viewports without horizontal overflow. This was a local documentation and parser check. Hosted registration, billing, email and AI availability remain unverified.
