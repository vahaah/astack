export type SourceFile = { readonly path: string; readonly text: string };

export type NameFinding = {
	readonly path: string;
	readonly line: number;
	readonly name: string;
};

const NAMED =
	"(?:Semigroup|Monoid|Semilattice|Homomorphism|Functor|Applicative|Monad|NaturalTransformation|Catamorphism|Coalgebra|TotalOrder|Retract|Idempotent)";
const PASCAL_ONLY = /(?:Retract|Idempotent)$/;
const PREDICATE = /^_*(?:[Ii]s|[Hh]as|[Cc]an|[Ss]hould)[A-Z]/;
const DECLARATION = new RegExp(
	`^\\s*(?:(?:export|default|declare|public|private|internal|open|final|abstract|static|async|data|sealed|pub(?:\\([^)]*\\))?)\\s+)*(?:const|let|var|val|type|interface|class|function|fun|def|struct|enum|trait|protocol|func|fn|object)\\s+([A-Za-z_]\\w*${NAMED})\\b`,
);
const PYTHON_VALUE = new RegExp(
	`^([A-Za-z_]\\w*${NAMED})\\s*(?::[^=]+)?=(?!=)`,
);
const MENTION = new RegExp(`\\b[A-Za-z_]\\w*${NAMED}\\b`, "g");

const LINE_STRING = String.raw`"(?:\\.|[^"\\\n])*"`;
const C_COMMENT = String.raw`\/\/[^\n]*|\/\*[\s\S]*?\*\/`;
const LONG_STRING = String.raw`("""|''')(?:\\[\s\S]|(?!\1)[^\\])*\1`;
const CHARACTER = String.raw`'(?:\\.|[^'\\\n])'`;
const STRINGS: readonly (readonly [RegExp, RegExp])[] = [
	[
		/\.py$/,
		new RegExp(
			String.raw`#[^\n]*|${LONG_STRING}|${LINE_STRING}|'(?:\\.|[^'\\\n])*'`,
			"g",
		),
	],
	[
		/\.(?:swift|kts?)$/,
		new RegExp(`${C_COMMENT}|${LONG_STRING}|${LINE_STRING}|${CHARACTER}`, "g"),
	],
	[
		/\.go$/,
		new RegExp(`${C_COMMENT}|\`[^\`]*\`|${LINE_STRING}|${CHARACTER}`, "g"),
	],
];

function claims(name: string): boolean {
	return (
		!PREDICATE.test(name) && (!PASCAL_ONLY.test(name) || /^[A-Z]/.test(name))
	);
}

function spaced(text: string): string {
	return text.replace(/[^\n]/g, " ");
}

function codeOf({ path, text }: SourceFile): string {
	const strings = STRINGS.find(([shape]) => shape.test(path))?.[1];
	if (strings !== undefined) return text.replace(strings, spaced);
	const code = text.replace(/\/\*[\s\S]*?\*\//g, spaced);
	return /\.[cm]?[jt]sx?$/.test(path) ? code.replace(/`[^`]*`/g, spaced) : code;
}

function declaredIn(file: SourceFile): readonly NameFinding[] {
	return codeOf(file)
		.split("\n")
		.flatMap((text, index) => {
			const name =
				DECLARATION.exec(text)?.[1] ??
				(file.path.endsWith(".py") ? PYTHON_VALUE.exec(text)?.[1] : undefined);
			return name === undefined
				? []
				: [{ path: file.path, line: index + 1, name }];
		});
}

function mentionedIn(file: SourceFile): readonly NameFinding[] {
	const found: NameFinding[] = [];
	let inside = false;
	for (const [index, text] of file.text.split("\n").entries()) {
		if (/^ {0,3}(?:```|~~~)/.test(text)) {
			inside = !inside && /^ {0,3}(?:```|~~~)\s*domain\s*$/.test(text);
			continue;
		}
		if (!inside) continue;
		for (const [name] of text.matchAll(MENTION))
			found.push({ path: file.path, line: index + 1, name });
	}
	return found;
}

export function unregisteredNames(
	files: readonly SourceFile[],
	registered: ReadonlySet<string>,
): readonly NameFinding[] {
	return files
		.flatMap((file) =>
			file.path.endsWith(".md") ? mentionedIn(file) : declaredIn(file),
		)
		.filter(({ name }) => claims(name) && !registered.has(name));
}
