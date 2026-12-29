# Freight Quote

Implement `quoteFreight` as a pure function returning a parcel shipping quote or rejection reason.

```ts
export type ServiceTier = "ground" | "air" | "overnight";
export type Zone = "local" | "regional" | "national" | "remote";
export type Parcel = {
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  tier: ServiceTier;
  zone: Zone;
  hazmat: boolean;
  declaredValueCents: number;
  memberTier: "none" | "silver" | "gold";
};
export type Quote =
  | { ok: true; totalCents: number; billableKg: number }
  | { ok: false; reason: "invalid" | "oversize" | "restricted" };
export function quoteFreight(parcel: Parcel): Quote
```

Check rejections in order and return the first match:

1. **Invalid**: `weightKg <= 0`, any dimension `<= 0`, or `declaredValueCents < 0` returns `"invalid"`.
2. **Oversize**: `weightKg > 70`, any side `> 150`, or `lengthCm + 2 * (widthCm + heightCm) > 300` returns `"oversize"`.
3. **Restricted**: `hazmat` true with `tier` `"air"` or `"overnight"`, or `zone` `"remote"`, returns `"restricted"`.

For accepted parcels:

- **Billable weight**: Volumetric weight is `(lengthCm * widthCm * heightCm) / 5000`. Set `billableKg` to `Math.ceil(Math.max(weightKg, volumetric))`, with a minimum of `2`.
- **Base and weight**: Tier base fee (`ground` 500, `air` 1400, `overnight` 2600) plus `billableKg` times zone per-kg rate (`local` 125, `regional` 180, `national` 260, `remote` 400), all in cents.
- **Surcharges**: Add 900 cents for `zone` `"remote"`, waived for `"gold"` members. Add 1500 cents for `hazmat`.
- **Discount**: Subtract a member discount from base, weight, and surcharges: 10% for `"silver"`, 20% for `"gold"`, rounded down to whole cents. `"overnight"` gets no discount.
- **Insurance**: 0 up to 10,000 cents declared value. Above 10,000, add 2% of the excess rounded up to whole cents, capped at 5,000 cents. Not discounted.
- **Minimum**: Clamp `totalCents` to at least 650 cents.
