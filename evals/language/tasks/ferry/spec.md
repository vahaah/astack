# Board a river ferry

Implement a pure function that returns the booking IDs in boarding order. Leave the queue and its entries unchanged. The seat count, the optional bicycle limit, and all numbers in the queue are nonnegative integers up to 500. Each party has at least one person. IDs are case-sensitive strings and can recur.

```ts
export function boardFerry(queue: readonly { id: string, people: number, bikes: number, wait: number, pass?: boolean }[], seats: number, racks?: number): string[]
```

First reconcile repeat requests for the same ID. Retain only the entry with the longest wait in minutes. For equal waits keep the last occurrence. The retained entry supplies every field and its own original position. Do this before considering whether a party fits.

Rank the retained parties in three groups. Parties waiting at least 40 minutes board first, regardless of pass status. Of the rest, pass holders board next. Everyone else boards last. A missing pass flag means false. Within each group, prefer longer waits. Break equal waits in favor of smaller parties, then prefer the earlier original position. Bicycles have no effect on rank.

Start with the given number of passenger seats and the given number of bicycle racks. If the rack limit is omitted, use two. Each person takes one seat. The first bicycle of a pass holder's party folds away and needs no rack, even in the first group. Each other bicycle needs one rack.

Consider each ranked party once. If either resource would run out before the entire party boards, skip it without consuming anything and continue. Otherwise board everyone in that party together and deduct their resource use. Return an empty list when nobody boards.
