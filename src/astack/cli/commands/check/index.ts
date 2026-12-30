import type { Command } from "../../command.ts";
import { command as adr } from "./adr.ts";
import { command as ciPins } from "./ci-pins.ts";
import { command as comments } from "./comments.ts";
import { command as effects } from "./effects.ts";
import { command as flakes } from "./flakes.ts";
import { command as hardeningProfile } from "./hardening-profile.ts";
import { command as laws } from "./laws.ts";
import { command as migrations } from "./migrations.ts";
import { command as plan } from "./plan.ts";
import { command as pr } from "./pr.ts";
import { command as prHead } from "./pr-head.ts";
import { command as proof } from "./proof.ts";
import { command as reviewGrowth } from "./review-growth.ts";
import { command as specDrift } from "./spec-drift.ts";
import { command as stackConfig } from "./stack-config.ts";
import { command as ste } from "./ste.ts";
import { command as ticket } from "./ticket.ts";
import { command as types } from "./types.ts";

export const CHECKS: readonly Command<number | Promise<number>>[] = [
	comments,
	types,
	ticket,
	pr,
	plan,
	ste,
	migrations,
	stackConfig,
	ciPins,
	prHead,
	reviewGrowth,
	specDrift,
	proof,
	hardeningProfile,
	effects,
	adr,
	laws,
	flakes,
];
