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

const BASE_CENTS: Record<ServiceTier, number> = {
	ground: 500,
	air: 1400,
	overnight: 2600,
};

const ZONE_RATE_CENTS: Record<Zone, number> = {
	local: 125,
	regional: 180,
	national: 260,
	remote: 400,
};

export function quoteFreight(parcel: Parcel): Quote {
	if (
		parcel.weightKg <= 0 ||
		parcel.lengthCm <= 0 ||
		parcel.widthCm <= 0 ||
		parcel.heightCm <= 0 ||
		parcel.declaredValueCents < 0
	) {
		return { ok: false, reason: "invalid" };
	}

	const girthPlusLength =
		parcel.lengthCm + 2 * (parcel.widthCm + parcel.heightCm);
	if (
		parcel.weightKg > 70 ||
		parcel.lengthCm > 150 ||
		parcel.widthCm > 150 ||
		parcel.heightCm > 150 ||
		girthPlusLength > 300
	) {
		return { ok: false, reason: "oversize" };
	}

	if (
		parcel.hazmat &&
		(parcel.tier === "air" ||
			parcel.tier === "overnight" ||
			parcel.zone === "remote")
	) {
		return { ok: false, reason: "restricted" };
	}

	const volumetricKg =
		(parcel.lengthCm * parcel.widthCm * parcel.heightCm) / 5000;
	const billableKg = Math.max(
		2,
		Math.ceil(Math.max(parcel.weightKg, volumetricKg)),
	);

	const baseAndWeight =
		BASE_CENTS[parcel.tier] + billableKg * ZONE_RATE_CENTS[parcel.zone];
	const remoteSurcharge =
		parcel.zone === "remote" && parcel.memberTier !== "gold" ? 900 : 0;
	const hazmatSurcharge = parcel.hazmat ? 1500 : 0;

	const discountable = baseAndWeight + remoteSurcharge + hazmatSurcharge;
	const discountRate =
		parcel.tier === "overnight"
			? 0
			: parcel.memberTier === "gold"
				? 0.2
				: parcel.memberTier === "silver"
					? 0.1
					: 0;
	const discount = Math.floor(discountable * discountRate);

	const insurance =
		parcel.declaredValueCents <= 10_000
			? 0
			: Math.min(5_000, Math.ceil((parcel.declaredValueCents - 10_000) * 0.02));

	const totalCents = Math.max(650, discountable - discount + insurance);
	return { ok: true, totalCents, billableKg };
}
