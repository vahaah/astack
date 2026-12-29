We run the last freight ferry to Alder Station. Its captain needs a TypeScript function that closes the manifest at a given minute. Some freight gets a second chance when we release protected deck space. We also need to tell the depot exactly why a crate stayed behind. Deliver one module with this public interface.

```ts
export type Crate = {
  id: string
  lodged: number
  ready?: number
  expiry?: number
  mass: number
  kind?: "mail" | "chill" | "tools"
  rescue?: boolean
  sealed?: boolean
  owner: string
}
export type Sailing = {
  close: number
  capacity: number
  reserve?: number
  sockets?: number
  crates: Crate[]
}
export type Manifest = {
  loaded: string[]
  left: { id: string, reason: "late" | "expired" | "seal" | "owner" | "power" | "space" }[]
  free: number
  sockets: number
}
export function load(sailing: Sailing): Manifest
```

Inputs are valid. Numbers are whole and between zero and one million inclusive. Mass is always positive. All times count minutes on one common clock. IDs are unique uppercase English letter strings and owner names are nonempty strings compared exactly. Omitted flags are false, omitted kind means tools and missing ready means lodged. Lodged is the time the depot took the order. The ready time, if present, is at least the lodged time.

Screen every crate before making the queue. Record only the first applicable rejection in this order. Reject as late if the ready time is after close, even for rescue freight. Reject as expired if the expiry time is at or before close. A missing expiry never expires. Reject unsealed chilled freight for seal, except that rescue freight may go unsealed if its mass is at most 25 kilograms. A chilled rescue crate of exactly 25 kilograms still needs the seal if it has waited at least 60 minutes from ready to close. No other kind needs a seal.

Assign each survivor to its first matching group. Rescue freight goes first. Next comes mail lodged at least 120 minutes before close. Then come chilled crates, then all other mail, then tools. Within a group give precedence to the earliest expiry, with no expiry last. Break remaining ties by earlier ready time, then smaller original mass, then ascending alphabetical ID, with a prefix before its longer form. Do not reorder this queue as space runs out.

Capacity and reserve count deck units. For each crate take its mass in kilograms and add six kilograms if chilled. Round the resulting weight up to a whole number of ten kilogram blocks. Each block uses one unit. Add one further unit for tools only, after rounding. A sealed mail crate gets a reduction of one unit, with a minimum charge of one. Rescue status never changes the charge.

The captain initially protects a share of capacity for rescue and chilled crates. Use the supplied reserve or, when omitted, one quarter of capacity rounded up. Cap that figure first at eight units and then at half the initial capacity rounded down. This protected amount is fixed throughout the first pass. A crate is ordinary if it is neither rescue nor chilled. Ordinary crates must leave at least that many units free after loading. Rescue and chilled crates can use the whole remaining deck. Even after they do so, the same floor applies to subsequent ordinary crates until the second pass.

Start with all capacity free and the given number of sockets, default two. For each queued crate check the following conditions in order. Once two crates from its owner are aboard, reject for owner, except that rescue crates may still board. Count all loaded rescue crates toward that owner's total. Each chilled crate needs one free socket unless sealed and weighing at most 14 kilograms before packing. Rescue confers no power exemption. Reject for power if a required socket is unavailable. Reject for space if the charge exceeds the free units. These rejections are final.

If those checks pass but loading would violate the protected floor for an ordinary crate, defer it without consuming anything. Otherwise load it immediately. Deduct its charge and any required socket and update its owner's count. Continue past every failure or deferral.

After one pass remove the floor completely. Try only the deferred crates again, once in their original queue order. Repeat all boarding checks with the current counts, including the owner check before space. Never remove a loaded crate. Return the loaded IDs in actual boarding order in loaded. Put each rejected ID with its reason in left, in original input order regardless of rejection stage. Report remaining units as free and unused sockets as sockets, including when the depot sent no crates.
