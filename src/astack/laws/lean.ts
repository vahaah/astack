export type LeanOutcome =
	| { readonly kind: "proved" }
	| { readonly kind: "open"; readonly axioms: readonly string[] }
	| { readonly kind: "failed" }
	| { readonly kind: "unknown" };

const STANDARD = new Set(["propext", "Classical.choice", "Quot.sound"]);

export function leanSource(text: string, theorem: string): string {
	return `${text.trimEnd()}\n\n#print axioms ${theorem}\n`;
}

export function leanOutcome(
	theorem: string,
	status: number | null,
	text: string,
): LeanOutcome {
	if (status !== 0) return { kind: "failed" };
	const lines = [
		...text.matchAll(
			/^'([^'\n]+)' (?:does not depend on any axioms|depends on axioms: \[([^\]]*)\])/gm,
		),
	].filter((match) => match[1] === theorem);
	const last = lines.at(-1);
	if (last === undefined) return { kind: "unknown" };
	const axioms = (last[2] ?? "")
		.split(",")
		.map((axiom) => axiom.trim())
		.filter((axiom) => axiom !== "" && !STANDARD.has(axiom));
	return axioms.length === 0 ? { kind: "proved" } : { kind: "open", axioms };
}
