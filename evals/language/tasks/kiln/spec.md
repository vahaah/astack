# Price a kiln booking

Implement this pure function for a pottery studio. Return an integer number of cents for one booking. Return a refusal string instead when a booking cannot go ahead. All numeric inputs are nonnegative integers at most 10000. The piece count includes every item submitted together.

```ts
export function kilnPrice(pieces: number, minutes: number, finish: "raw" | "glaze", member: boolean, rush?: boolean, credit?: number): number | "empty" | "split" | "slow"
```

Apply refusals in the following order. An order with zero pieces or zero minutes is empty and returns "empty". The kiln holds twelve raw pieces or eight glazed pieces. Return "split" if the count exceeds the relevant capacity. Rush service defaults to false. Return "slow" for a rush booking over ninety minutes, even for members. There is no time limit on ordinary service within the input range.

Start the bill at 325 cents. This covers the first thirty minutes. Charge 80 cents per additional fifteen minutes or fraction thereof. For a glazed booking add 47 cents per piece, including pieces fired during the first thirty minutes.

Members get a fifth off this subtotal, rounded down to the nearest whole cent of discount. Then charge rush bookings a quarter of the discounted bill as a surcharge, rounded up to the next whole cent when fractional. For a nonmember use the full subtotal for that surcharge.

Credit is in cents and defaults to zero. Apply it last. It can reduce the final charge only as far as 200 cents. Ignore any excess credit.
