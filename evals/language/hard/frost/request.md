We insure the orchards of Glass Valley against spring frost. A grower can send several reports on the same day and one cold spell can span several nights. Please write a single TypeScript module to settle a policy from those reports. Our statements show a row for each covered spell, including spells that earn nothing. Use the following public interface.

```ts
export type Report = {
  id: string
  day: number
  filed: number
  loss: number
  source?: "meter" | "visit" | "phone"
  verified?: boolean
  thaw?: boolean
}
export type Policy = {
  start: number
  end: number
  limit: number
  excess?: number
  premium?: boolean
  reports: Report[]
}
export type Claim = {
  first: number
  last: number
  peak: string
  loss: number
  due: number
  paid: number
}
export function adjust(policy: Policy): Claim[]
```

All amounts are whole cents. Inputs use whole numbers between zero and one million inclusive. The policy covers at most 365 days and end is greater than start. Dates use a single count of days. Day is the date of the frost and filed is the date the office received the report, always on or after day. IDs are unique strings of uppercase English letters. Alphabetical order puts a prefix before any extension. Absent flags are false and a missing source means phone.

Keep reports with a frost date on or after start and strictly before end. Filing after the policy ends is allowed. The ordinary deadline is the third day after the frost, inclusive. Verified reports get through the seventh day instead, except that phone reports use the ordinary deadline even if verified. A premium policy extends the applicable deadline by one day for a meter only. Filter reports before comparing rival accounts. A zero loss report is still a report.

Choose one report per frost date. Use the first applicable category, in this priority order. A verified visit wins over everything else, followed by any meter, then other verified reports, then unverified visits, then the rest. Break ties by larger reported loss before any discount, then earlier filing date, then alphabetical ID. Only the chosen report supplies the thaw flag for that date. Visit and meter losses count in full. For a phone report take three quarters of its loss rounded down to a cent, even when verified.

Process the chosen reports from earliest frost date to latest. The first begins a spell. Join the next report to the current spell when it is one or two days after the previous chosen report and that previous report has no thaw. A thaw ends a spell after its own day. With premium cover, also join reports exactly three days apart when both endpoints are verified and the extension is available. This extension cannot cross a thaw and cannot be used twice in the same spell. Whenever reports do not join, begin a new spell with the later report. Starting another spell restores the extension. Use actual frost dates for first and last, regardless of filing dates or missing days.

The peak is the ID of the report with the largest counted loss in the spell, choosing the earliest frost date on a tie. Credit the full counted loss of that peak plus half the sum of all other counted losses in that spell. Round the half down once after adding those other losses. Cap the result at 10000 cents per spell and show this capped amount as loss.

Use a separate deductible for each spell. Use the policy excess if specified, including zero, or 500 cents by default. Waive it when the peak is verified and the capped loss is at least 4000 cents, except that a phone peak never earns this waiver. If there is no waiver, premium cover reduces the deductible by half, rounding the amount still owed by the grower up to whole cents. Subtract the applicable deductible from loss with a floor of zero.

Reimburse 80 percent of that difference, or 90 percent for premium cover. Round down to cents and then cap at 7000 cents per spell. Record this amount as due before considering the policy limit.

If the sum of all dues fits within limit, pay each in full. Otherwise allocate exactly the limit among the spells in proportion to their dues. First assign each the whole cents obtained by rounding its exact proportional share down. Hand out the remaining cents one per spell in descending order of the fractional remainder. For equal fractions prefer the spell with higher due, then the earlier first day. Use exact arithmetic for these comparisons. Report the final amount as paid. Always return rows by ascending first day, even when the order used for spare cents was different. With no eligible dates return an empty array.
