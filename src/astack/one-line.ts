const LINE_BREAKING = /[\p{Cc}\u2028\u2029]/gu;

export function oneLine(text: string): string {
	return text.replace(
		LINE_BREAKING,
		(char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
	);
}
