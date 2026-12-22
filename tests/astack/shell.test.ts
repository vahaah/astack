import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	fileWrites,
	type ShellStep,
	shellSteps,
	stepWrites,
} from "../../src/astack/shell.ts";

type Form = {
	readonly group: string;
	readonly command: string;
	readonly steps?: readonly string[];
};

const forms: readonly Form[] = JSON.parse(
	readFileSync(join(import.meta.dir, "../fixtures/guard-bypass.json"), "utf8"),
).forms;

function rendered(step: ShellStep): string {
	const words = step.simple.words.map((word) =>
		word.dynamic ? `$${word.value}` : word.value,
	);
	const mark = step.unreadable === undefined ? "" : ` [${step.unreadable}]`;
	return `${words.join(" ")}${mark}`;
}

function plain(command: string): readonly string[] {
	return shellSteps(command, "/work/repo").map(rendered);
}

describe("the plain form of each shell step", () => {
	test.each(
		forms.flatMap((form) =>
			form.steps === undefined ? [] : [[form.command, form.steps] as const],
		),
	)("the probe form %s runs the plain steps %p", (command, steps) => {
		expect(plain(command)).toEqual([...steps]);
	});

	test.each([
		["sudo -u root -E LEFTHOOK=0 git push", ["LEFTHOOK=0 git push"]],
		[
			"LEFTHOOK=0 bash -c 'git status; git push'",
			["LEFTHOOK=0 git status", "LEFTHOOK=0 git push"],
		],
		["timeout -s KILL 60 nice -5 git clean -fd", ["git clean -fd"]],
		[
			"find . -name x | xargs -I% git checkout %",
			["find . -name x", "git checkout $%"],
		],
		[
			"for f in $(git ls-files); do git checkout $f; done",
			["git ls-files", "git checkout $f"],
		],
		["function f { git reset --hard; }", ["git reset --hard"]],
		["cd sub && git reset --hard", ["git reset --hard"]],
	])("%s runs %p", (command, steps) => {
		expect(plain(command)).toEqual(steps);
	});

	test.each([
		["sudo -s git reset --hard", "sudo -s git reset --hard [wrapper]"],
		['"$GIT" reset --hard', "$GIT reset --hard [program]"],
		['bash -c "git reset --hard $REF"', "bash -c $git reset --hard REF [body]"],
		["cd ~ && git reset --hard", "git reset --hard [folder]"],
		["popd && git reset --hard", "git reset --hard [folder]"],
	])("%s holds the unreadable step %s", (command, step) => {
		expect(plain(command)).toContain(step);
	});

	test("a body past 4 levels is unreadable, and astack reads no step in it", () => {
		expect(
			plain("echo $(echo $(echo $(echo $(echo $(git reset --hard)))))"),
		).toEqual(["echo $ [depth]", "echo $", "echo $", "echo $", "echo $"]);
	});

	test("a cd moves the folder of each later step, and a body keeps its own folder", () => {
		const steps = shellSteps(
			"cd sub && bash -c 'cd ../b && git status' && git log",
			"/work/repo",
		);
		expect(steps.map((step) => [step.values.join(" "), step.dir])).toEqual([
			["git status", "/work/repo/b"],
			["git log", "/work/repo/sub"],
		]);
	});

	test("a pipe feeds tee from the step before it, also when tee has a substitution", () => {
		const writes = fileWrites(
			shellSteps("echo hi | tee $(echo out.txt) notes.md", "/work"),
		);
		expect(writes.map((write) => [write.target.value, write.body])).toEqual([
			["", "hi\n"],
			["notes.md", "hi\n"],
		]);
	});

	test("&> and &>> write the stdout of the step to their target, and no step runs in the background", () => {
		const steps = shellSteps("echo hi &> a.md; echo ho &>> b.md", "/work");
		expect(steps.map((step) => step.simple.background === true)).toEqual([
			false,
			false,
		]);
		expect(
			fileWrites(steps).map((write) => [
				write.target.value,
				write.append,
				write.body,
			]),
		).toEqual([
			["a.md", false, "hi\n"],
			["b.md", true, "ho\n"],
		]);
	});
});

const ISSUE_61_CASE = `case "$raw" in\n prefix:*) tok="\${raw#prefix:}";; esac; curl -sS "$url"`;

describe("[control:sg-case-arm] case arms and quoted expansions", () => {
	test.each([
		[ISSUE_61_CASE, ["$tok={raw#prefix:}", "curl -sS $url"]],
		[
			"case $x in a|b) echo one;; (c) echo two;& d) echo three;;& *) echo four;; esac",
			["echo one", "echo two", "echo three", "echo four"],
		],
		[
			`case $x in ")"|'a)') echo q;; esac; echo after`,
			["echo q", "echo after"],
		],
		[
			"case $(git status) in $(git diff)) echo $(git log);; esac; echo $(git show)",
			["git status", "git diff", "git log", "echo $", "git show", "echo $"],
		],
		[
			"if true; then case $x in a*) for f in *; do echo $f; done;; esac; fi",
			["true", "echo $f"],
		],
		["(case $x in a) echo sub;; esac) && echo out", ["echo sub", "echo out"]],
		[
			"case $a in x) case $b in y) echo in;; esac;; z) echo out;; esac",
			["echo in", "echo out"],
		],
		["case $x in\n  a) echo last\nesac\necho esac", ["echo last", "echo esac"]],
		['case "$x"\nin\n  a*) echo multi;;\nesac', ["echo multi"]],
		['"case" x in; echo hi; echo bye', ["case x in", "echo hi", "echo bye"]],
		['echo "$(case "$a" in foo) echo arm;; esac)"', ["echo arm", "echo $"]],
		[
			'echo "$(case "$a" in (foo|bar) echo arm;; esac)"',
			["echo arm", "echo $"],
		],
		[
			"bash -O extglob -c '(cd /state; case x in @(x|y)) rm gates/a;; esac)'",
			["rm gates/a"],
		],
		["case x in (@(a|!(b|c))) echo deep;; esac", ["echo deep"]],
		['echo "$(case x in @(x|y)) echo arm;; esac)"', ["echo arm", "echo $"]],
		["echo \"$(case '' in '') touch a;; esac)\"", ["touch a", "echo $"]],
		["echo \"$(case ''# in ''#) touch a;; esac)\"", ["touch a", "echo $"]],
		["echo \"$(case x in ''@(x|y)) touch a;; esac)\"", ["touch a", "echo $"]],
	])("%s runs only the arm bodies %p", (command, steps) => {
		expect(plain(command)).toEqual(steps);
	});

	test("a quoted expansion splits only in an @ form, and $? adds no glob", () => {
		const [step] = shellSteps(
			`echo "\${path#/}" "$1" "$*" "$@" $? "\${x:-"a b"}"`,
			"/work/repo",
		);
		expect(step?.words.slice(1)).toEqual([
			{ value: "{path#/}", dynamic: true, quoted: true },
			{ value: "1", dynamic: true, quoted: true },
			{ value: "*", dynamic: true, quoted: true },
			{ value: "@", dynamic: true, quoted: true, splits: true },
			{ value: "?", dynamic: true, splits: true },
			{ value: "{x:-a", dynamic: true, quoted: true, splits: true },
			{ value: "b}", dynamic: false, quoted: true },
		]);
	});

	test("the issue 61 case gives no glob and no split", () => {
		const words = shellSteps(ISSUE_61_CASE, "/work/repo").flatMap(
			(step) => step.simple.words,
		);
		expect(words.filter((word) => word.expands || word.splits)).toEqual([]);
	});
});

type Shown = readonly [string, string, readonly string[], string];

function shownWrites(command: string): readonly Shown[] {
	return shellSteps(command, "/work/repo").map((step) => {
		const { redirects, operands } = stepWrites(step);
		const kind =
			operands.kind === "none"
				? "none"
				: `any${operands.script ? " script" : ""}`;
		return [
			rendered(step),
			step.dir,
			redirects.map((target) => target.value),
			kind,
		];
	});
}

describe("[control:sg-output-redirects] output redirects keep their step", () => {
	test.each([
		["cd /", []],
		[
			"cd / > /g/x; cat y",
			[
				["cd /", "/work/repo", ["/g/x"], "none"],
				["cat y", "/", [], "none"],
			],
		],
		["> /g/x", [["", "/work/repo", ["/g/x"], "none"]]],
		[
			"(echo x) > /g/a",
			[
				["echo x", "/work/repo", [], "none"],
				["", "/work/repo", ["/g/a"], "none"],
			],
		],
		[
			"{ echo x; } >> /g/b",
			[
				["echo x", "/work/repo", [], "none"],
				["", "/work/repo", ["/g/b"], "none"],
			],
		],
		[
			"case a in a) echo;; esac 2> /g/c",
			[
				["echo", "/work/repo", [], "none"],
				["", "/work/repo", ["/g/c"], "none"],
			],
		],
		[
			"(cat) &> /g/d; { cat; } <> /g/e",
			[
				["cat", "/work/repo", [], "none"],
				["", "/work/repo", ["/g/d"], "none"],
				["cat", "/work/repo", [], "none"],
				["", "/work/repo", ["/g/e"], "none"],
			],
		],
		["cat < /g/f 2>&1 >&-", [["cat", "/work/repo", [], "none"]]],
		["cat 2>& 1", [["cat", "/work/repo", [], "none"]]],
		["echo x >&123.txt", [["echo x", "/work/repo", ["123.txt"], "none"]]],
		[
			"(cd /; printf x) > example.txt",
			[
				["printf x", "/", [], "any"],
				["", "/work/repo", ["example.txt"], "none"],
			],
		],
		["(cd /); (pwd)", [["pwd", "/work/repo", [], "any"]]],
		[
			"bash -O extglob -c '(cd /state; case x in @(x|y)) rm gates/a;; esac)'",
			[["rm gates/a", "/state", [], "any"]],
		],
		[
			"sh -c 'echo hi' > /g/x",
			[
				["", "/work/repo", ["/g/x"], "none"],
				["echo hi", "/work/repo", [], "none"],
			],
		],
		["(cat) < /g/f", [["cat", "/work/repo", [], "none"]]],
		[
			"cd / > /dev/null; > /dev/null; echo x >/dev/null",
			[["echo x", "/", [], "none"]],
		],
	] as const)("%s gives the writes %p", (command, shown) => {
		expect(shownWrites(command)).toEqual(shown);
	});
});

describe("[control:sg-step-writes] the operand writes of a step", () => {
	test.each([
		["df -h / | tail -1", ["none", "none"]],
		["cd ~ && export A=1 && echo ~ && [ -d ~/.local ]", Array(4).fill("none")],
		[
			'test -d ~ && test -d "$HOME" && [ "$a" = "$b" ]',
			["none", "none", "none"],
		],
		[
			"test -v 'a[$(touch x)]' && [ -v 'a[$(touch x)]' ] && test -v \"$x\" && test -R 'a[$(touch x)]'",
			Array(4).fill("any"),
		],
		[
			'test "$op" \'a[$(touch x)]\' && test "$op" "$val" && test $x',
			Array(3).fill("any"),
		],
		[
			"export && export -p && export FOO && export 'a[$(touch x)]=1' && export \"$x\"",
			["none", "none", "none", "any", "any"],
		],
		[
			'export "A$n=1" && export A"$n"=1 && export "A$n"=1 && export "$a=1$b" && export A{x,y}=1',
			Array(5).fill("any"),
		],
		["export $(cat <<'EOF'\nA=1 b[$(id>x)1]=1\nEOF\n)", ["any"]],
		["export -i A='a[$(touch x)]' && export A=B", ["any", "any"]],
		["grep -r x ~ && cat a b && head -1 c && stat d", Array(4).fill("none")],
		["find . -name '*.md' -type f", ["none"]],
		["find . -delete", ["any script"]],
		["find -- . -fprint out", ["any"]],
		["find . -exec rm {} \\;", ["any script"]],
		["find . -path *.md", ["any"]],
		['find . -path "$x"', ["any"]],
		["file / && file -- -C", ["none", "none"]],
		[
			"file -b -- -C && file -F: -- -C && file --separator : / && file --extension -- -C",
			["none", "none", "none", "none"],
		],
		["file -C -m x", ["any"]],
		["file -0C -m x", ["any"]],
		["file -iC x && file -CL x && file --compile x", ["any", "any", "any"]],
		["file -F -- -C -m x && file -bF -- -C -m x", ["any", "any"]],
		[
			"file --separator -- -C -m x && file --sep -- -C -m x && file --exclude-quiet -- -C -m x",
			["any", "any", "any"],
		],
		["file --ext -C -m x && file --unknown -- -C", ["any", "any"]],
		['file "$x"', ["any"]],
		["less -o out f", ["any"]],
		[
			"tr a b && uniq a && rg x && git diff && git -C r status",
			["none", "any", "any", "any", "any"],
		],
		[
			"uniq a b && rg --pre c x && git diff --output=o && git -c a=b diff && git grep -Oc x",
			["any", "any", "any", "any script", "any script"],
		],
		[
			'astack check ste "$F" && astack check-pr - && astack skill-path "$S"',
			["none", "none", "none"],
		],
		[
			'astack check proof && astack check-pr-head && astack check "$X" && astack gates run && astack plan x',
			Array(5).fill("any"),
		],
		["./cat f", ["any"]],
		["rm -rf x && mv a b && cp a b && touch t", Array(4).fill("any")],
		[
			"python3 -c 'x' && node --eval x && sed -ne p f",
			Array(3).fill("any script"),
		],
		['"$p" -c x', ["any script"]],
	])("%s gives the operand writes %p", (command, kinds) => {
		expect(shownWrites(command).map((shown) => shown[3])).toEqual(kinds);
	});
});
