export type SourceFile = { readonly path: string; readonly text: string };

export type NameFinding = {
	readonly path: string;
	readonly line: number;
	readonly name: string;
};

const NAMED =
	"(?:Semigroup|Monoid|Semilattice|Homomorphism|Functor|Applicative|Monad|NaturalTransformation|Catamorphism|Coalgebra)";
const DECLARATION = new RegExp(
	`^\\s*(?:(?:export|default|declare|public|private|internal|open|final|abstract|static|async|pub(?:\\([^)]*\\))?)\\s+)*(?:const|let|var|type|interface|class|function|def|struct|enum|trait|protocol|func|fn|object)\\s+([A-Za-z_]\\w*${NAMED})\\b`,
);
const MENTION = new RegExp(`\\b[A-Za-z_]\\w*${NAMED}\\b`, "g");

function declaredIn(file: SourceFile): readonly NameFinding[] {
	return file.text.split("\n").flatMap((text, index) => {
		const name = DECLARATION.exec(text)?.[1];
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
		.filter(({ name }) => !registered.has(name));
}
