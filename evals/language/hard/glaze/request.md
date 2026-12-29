Our Saltmere pottery fair needs to publish the results of its glaze competition. Please write one TypeScript module that turns the jury's ballot log into a final list of placings and prizes. We use a single competition for all studios. We receive corrected ballots throughout the afternoon and freeze the results at a specified minute. Expose this function and these types.

```ts
export type Piece = {
  id: string
  studio: string
  novice?: boolean
  withdrawn?: boolean
  chips?: number
}
export type Ballot = {
  piece: string
  judge: string
  time: number
  colour: number
  finish: number
  void?: boolean
  home?: string
}
export type Show = {
  pieces: Piece[]
  ballots: Ballot[]
  close: number
  chair?: string
  prizes?: number[]
}
export type Result = {
  id: string
  status: "placed" | "out" | "damaged" | "short"
  score: number
  rank: number
  prize: number
}
export function judgeShow(show: Show): Result[]
```

Numbers are integers from zero through one million. Each mark for colour or finish is at most ten. IDs, studio names and judge names consist of uppercase English letters. Piece IDs are unique. Use ordinary alphabetical order with a prefix first wherever names or IDs decide a tie. Missing flags are false, missing chips means none and a missing chair gives everyone ordinary weight. Money is in whole cents.

Ignore ballots for unknown pieces and those cast later than close. For each piece and judge retain just the latest remaining ballot by time. If several have that same time take the last in the input. Do this before checking void or home. A retained void cancels that judge's contribution completely. A retained ballot that names the piece's studio as home also contributes nothing. The chair alone may contribute a nonvoid ballot for that same studio, and only when the piece is not a novice entry. A missing home never matches. Each ballot carries its own home declaration.

Give each piece its first matching status. A withdrawn piece is out. A piece with three or more chips is damaged. A piece with fewer than three contributing judges is short, although a novice with exactly two judges qualifies if one is the chair. Everyone else is placed. Report score, rank and prize as zero for all three unplaced statuses. Neither ballot weights nor the removal of extremes affect the number of judges used for qualification.

Calculate each contributing ballot's value as six times colour plus four times finish. When there are at least five contributing judges, sort their ballots by increasing value then increasing judge name. Discard the first and last ballots exactly once, even when the values coincide or the chair is at an end. When fewer than five judges contribute, keep all their ballots. The chair's remaining ballot has weight two and each other remaining ballot has weight one. Take the weighted mean of values, counting the chair's weight in both numerator and denominator, and round down to a whole point.

For a novice add five points to that mean, but limit the addition to the room below 95. If already at or above 95 leave the mean alone. Then deduct seven points per chip. After that deduction cap a two chip piece at 70 and a one chip piece at 88. No deduction or damage cap applies with zero chips. Finally stop at zero if the score would be negative.

Order placed pieces by higher final score, then the higher of the pieces’ minimum ballot values after trimming, then higher sum of retained finish marks, counting each retained judge once for that sum. If all three match the entries share a rank. Show tied pieces by ascending ID. A rank is one plus the number of placed entries strictly ahead on those three measures, so two winners leave third place next. Append all unplaced results in original piece order, with no grouping by status.

Use the supplied prize array in order from first place down, or use 1000, 600 and 300 cents when omitted. An empty array means no money. Positions beyond the array pay zero. A tied group pools the amounts for the consecutive positions it occupies, including any zero positions. Divide that pool equally among the group's pieces, rounding each share down to cents. Give one more cent to each of the first pieces in the group's display order until the remainder is gone. A lone piece takes its own position's amount.

Pay the shares in display order. Each studio can receive at most 1200 cents across all its pieces. Reduce each share to that studio's remaining allowance. Any amount this removes goes back to the fair. Do not redistribute it, change the ranks or alter how the next pool is calculated. Report only the actual payment in prize.
