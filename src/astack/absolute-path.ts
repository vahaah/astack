import { isAbsolute, sep } from "node:path";

export function absoluteIn(dir: string, path: string): string {
	return isAbsolute(path)
		? path
		: `${dir}${dir.endsWith(sep) ? "" : sep}${path}`;
}
