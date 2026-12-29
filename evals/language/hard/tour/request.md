Our Lantern Circuit payroll clerk needs a TypeScript function to settle one technician's tour day. The theatre sells short calls with minimum pay, and the ledger must show which call used each allowance. Please put this interface in one module and export only the function and types shown.

```ts
export type Call = {
  id: string
  start: number
  end: number
  duty?: "stage" | "drive" | "watch"
  lead?: boolean
  notice?: number
  emergency?: boolean
}
export type Day = {
  rate: number
  prior?: number
  holiday?: boolean
  calls: Call[]
}
export type Line = {
  id: string
  minutes: number
  night: number
  overtime: number
  wages: number
  travel: number
}
export function settle(day: Day): Line[]
```

All numbers are whole. Times count minutes from midnight at the start of the tour day. Each interval includes start and excludes end, with 0 <= start < end <= 1800. Work can run past the next midnight without a reset. Actual work intervals do not overlap. A cancelled booking can overlap anything. All amounts are in cents. The hourly rate is positive and at most 20000. The optional prior count is between zero and 1000. IDs are unique uppercase English strings. Missing flags are false and missing duty means stage.

Return one line per booking, sorted by earlier start first. For a common start put the later end first, then use ascending ID in ordinary alphabetic order, with a prefix first. Include even unpaid cancellations. For an empty day return an empty array.

A notice value, including zero, marks a cancellation and gives nonnegative minutes of warning. Apply the first matching cancellation term. At least 240 minutes earns nothing. Otherwise an emergency booking earns 90 minutes. Otherwise less than 60 minutes earns 60 minutes and all other cancellations earn 30. Pay these minutes at the plain hourly rate, rounded down to cents per line. Give such lines zero night, overtime and travel. Ignore them entirely when tracking work, gaps and allowances.

For a worked call start with the actual interval. A call longer than 300 minutes has an unpaid 30 minute meal beginning 240 minutes after its start. Watch staff eat on duty and keep those minutes, except a lead on watch still takes the unpaid meal. No other break applies. Count night minutes only within the remaining work. The night windows run from minute zero up to but excluding 360 and from minute 1320 through the end of this ledger.

Raise the remaining work minutes to the first applicable minimum. Emergency calls get 150, drives get 90, watches get 45 and stage calls get 120. Limit the resulting minutes to 600 per call, retaining the earliest minutes after meal removal. Count only retained night work. Any minutes added for the minimum earn no night premium. Report this final paid duration in minutes.

The first 480 paid work minutes of a day are regular. Prior gives paid minutes already counted before this batch and defaults to zero. Each worked call uses the remaining regular time in ledger order, including minutes added for its minimum. Report all excess minutes as overtime. Prior affects only this threshold.

For worked calls, divide the hourly rate by 60 to get the base pay per minute. Start wages with this base pay for every paid minute. Add half the base pay per overtime minute and a quarter of it per night minute. On holidays replace the overtime addition with a full minute of base pay and keep the night addition. Leads also get a tenth of the base pay for every paid minute except on drives. All additions can overlap. Sum the prorated amounts for the whole call before rounding up once to cents. Travel is separate from wages.

Compare each worked call with the immediately preceding worked call by taking its start minus that previous call's original end. The first has no travel payment. A gap of at least 90 but less than 360 minutes earns 700 cents. Increase that to 1100 if either call is a drive. Waive the payment when both are watches unless the later call is an emergency. Limit each otherwise eligible payment to 800 on holidays, then to the unused portion of a 1500 cent day allowance. Spend that allowance in ledger order and record the amount actually paid on the later line.

For example, a worked stage call from minute 350 to minute 380 has ten night minutes and 120 paid minutes. With 400 prior minutes it has 40 overtime minutes. A second call starting at minute 470 would meet the travel gap requirement even though the first call paid for more than the time on site.
