import { expect, test } from "bun:test";
import { type Parcel, quoteFreight } from "./solution.ts";

function baseParcel(overrides: Partial<Parcel> = {}): Parcel {
	return {
		weightKg: 2,
		lengthCm: 20,
		widthCm: 20,
		heightCm: 10,
		tier: "ground",
		zone: "local",
		hazmat: false,
		declaredValueCents: 0,
		memberTier: "none",
		...overrides,
	};
}

test("rejects non-positive weight, non-positive dimensions, or negative value as invalid", () => {
	expect(quoteFreight(baseParcel({ weightKg: 0 }))).toEqual({
		ok: false,
		reason: "invalid",
	});
	expect(quoteFreight(baseParcel({ widthCm: -5 }))).toEqual({
		ok: false,
		reason: "invalid",
	});
	expect(quoteFreight(baseParcel({ declaredValueCents: -1 }))).toEqual({
		ok: false,
		reason: "invalid",
	});
});

test("invalid takes precedence over oversize and restricted", () => {
	expect(
		quoteFreight(
			baseParcel({
				weightKg: 100,
				heightCm: 0,
				hazmat: true,
				tier: "air",
			}),
		),
	).toEqual({ ok: false, reason: "invalid" });
});

test("rejects parcels over 70 kg or with any side over 150 cm as oversize", () => {
	expect(quoteFreight(baseParcel({ weightKg: 70.1 }))).toEqual({
		ok: false,
		reason: "oversize",
	});
	expect(
		quoteFreight(baseParcel({ lengthCm: 151, widthCm: 10, heightCm: 10 })),
	).toEqual({
		ok: false,
		reason: "oversize",
	});
	expect(
		quoteFreight(
			baseParcel({ weightKg: 70, lengthCm: 150, widthCm: 35, heightCm: 40 }),
		),
	).toEqual({
		ok: true,
		totalCents: 500 + 70 * 125,
		billableKg: 70,
	});
});

test("rejects parcels whose length plus twice width and height exceeds 300 cm", () => {
	expect(
		quoteFreight(baseParcel({ lengthCm: 101, widthCm: 50, heightCm: 50 })),
	).toEqual({ ok: false, reason: "oversize" });
	expect(
		quoteFreight(baseParcel({ lengthCm: 100, widthCm: 50, heightCm: 50 })),
	).toEqual({
		ok: true,
		billableKg: 50,
		totalCents: 500 + 50 * 125,
	});
});

test("oversize takes precedence over restricted hazmat", () => {
	expect(
		quoteFreight(baseParcel({ weightKg: 75, hazmat: true, tier: "overnight" })),
	).toEqual({ ok: false, reason: "oversize" });
});

test("rejects hazmat on air, overnight, or remote zone as restricted", () => {
	expect(quoteFreight(baseParcel({ hazmat: true, tier: "air" }))).toEqual({
		ok: false,
		reason: "restricted",
	});
	expect(quoteFreight(baseParcel({ hazmat: true, tier: "overnight" }))).toEqual(
		{
			ok: false,
			reason: "restricted",
		},
	);
	expect(
		quoteFreight(baseParcel({ hazmat: true, tier: "ground", zone: "remote" })),
	).toEqual({ ok: false, reason: "restricted" });
});

test("uses ceiling of volumetric weight when it exceeds actual weight", () => {
	expect(
		quoteFreight(
			baseParcel({ weightKg: 5, lengthCm: 51, widthCm: 40, heightCm: 30 }),
		),
	).toEqual({
		ok: true,
		billableKg: 13,
		totalCents: 500 + 13 * 125,
	});
});

test("enforces minimum billable weight of 2 kg for light parcels", () => {
	expect(
		quoteFreight(
			baseParcel({ weightKg: 0.2, lengthCm: 5, widthCm: 5, heightCm: 5 }),
		),
	).toEqual({
		ok: true,
		billableKg: 2,
		totalCents: 750,
	});
});

test("computes base fee and per-kg rate across tiers and zones", () => {
	expect(
		quoteFreight(baseParcel({ weightKg: 3, tier: "air", zone: "regional" })),
	).toEqual({
		ok: true,
		billableKg: 3,
		totalCents: 1400 + 3 * 180,
	});
	expect(
		quoteFreight(
			baseParcel({ weightKg: 4, tier: "overnight", zone: "national" }),
		),
	).toEqual({
		ok: true,
		billableKg: 4,
		totalCents: 2600 + 4 * 260,
	});
});

test("adds 900-cent remote surcharge for non-gold members", () => {
	expect(
		quoteFreight(baseParcel({ weightKg: 2, tier: "air", zone: "remote" })),
	).toEqual({
		ok: true,
		billableKg: 2,
		totalCents: 3100,
	});
});

test("waives remote surcharge for gold members and applies 20% discount", () => {
	expect(
		quoteFreight(
			baseParcel({
				weightKg: 2,
				tier: "air",
				zone: "remote",
				memberTier: "gold",
			}),
		),
	).toEqual({
		ok: true,
		billableKg: 2,
		totalCents: 1760,
	});
});

test("adds 1500-cent hazmat surcharge for allowed ground non-remote parcels and discounts it for members", () => {
	expect(
		quoteFreight(
			baseParcel({
				weightKg: 2,
				tier: "ground",
				zone: "national",
				hazmat: true,
				memberTier: "silver",
			}),
		),
	).toEqual({
		ok: true,
		billableKg: 2,
		totalCents: 2268,
	});
});

test("rounds silver member discount down to whole cents on fractional amounts", () => {
	expect(
		quoteFreight(
			baseParcel({
				weightKg: 3,
				tier: "ground",
				zone: "local",
				memberTier: "silver",
			}),
		),
	).toEqual({
		ok: true,
		billableKg: 3,
		totalCents: 875 - 87,
	});
});

test("excludes overnight shipments from member discounts while still waiving remote surcharge for gold", () => {
	expect(
		quoteFreight(
			baseParcel({
				weightKg: 2,
				tier: "overnight",
				zone: "remote",
				memberTier: "gold",
			}),
		),
	).toEqual({
		ok: true,
		billableKg: 2,
		totalCents: 3400,
	});
});

test("charges insurance only above 10,000 cents, rounded up, capped at 5,000, and never discounted", () => {
	expect(quoteFreight(baseParcel({ declaredValueCents: 10_000 }))).toEqual({
		ok: true,
		billableKg: 2,
		totalCents: 750,
	});
	expect(
		quoteFreight(
			baseParcel({
				weightKg: 3,
				declaredValueCents: 10_001,
				memberTier: "gold",
			}),
		),
	).toEqual({
		ok: true,
		billableKg: 3,
		totalCents: 701,
	});
	expect(
		quoteFreight(baseParcel({ weightKg: 2, declaredValueCents: 400_000 })),
	).toEqual({
		ok: true,
		billableKg: 2,
		totalCents: 750 + 5_000,
	});
});

test("enforces 650-cent minimum total charge after discounts and insurance", () => {
	expect(
		quoteFreight(
			baseParcel({
				weightKg: 1,
				tier: "ground",
				zone: "local",
				memberTier: "gold",
			}),
		),
	).toEqual({
		ok: true,
		billableKg: 2,
		totalCents: 650,
	});
});
