# Record orchard frost alarms

Write this pure function to summarize a sensor log. Each array position is one minute. A number is an integer temperature from minus 50 through 50 degrees Celsius. A null means the sensor missed that minute. Return the zero-based indices where the alarm switches on, in chronological order. Leave the readings unchanged.

```ts
export function frostStarts(readings: readonly (number | null)[], coldRun?: number, active?: boolean): number[]
```

The alarm starts off unless active is true. An alarm already on when the log begins contributes no index by itself. Begin with all counts at zero. The coldRun argument is an integer from one through six and defaults to three.

While off, count successive readings at or below zero. Turn on at the reading that reaches coldRun. A reading at or below minus five turns the alarm on immediately, even with no earlier cold readings. A positive reading clears the cold count.

While on, keep the alarm on until two successive readings reach at least three degrees each. Any lower reading resets this warm count. Further cold readings during an alarm produce no new starts. Each switch in either direction clears both temperature counts.

In either state, a single missed minute preserves the temperature counts and the alarm state. A second consecutive missed minute clears both counts but leaves the alarm state alone. On the third consecutive miss, switch off without recording an index. Stay off for any further misses in that gap. Each numeric reading ends the gap and is processed normally, including the first one after a long gap.
