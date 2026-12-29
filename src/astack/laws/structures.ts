type Equations = Readonly<Record<string, string>>;

type Structure = {
	readonly operations: readonly string[];
	readonly signature: string;
	readonly laws: Equations;
	readonly use: string;
};

const SEMIGROUP = { assoc: "(a <> b) <> c = a <> (b <> c)" };
const MONOID = {
	...SEMIGROUP,
	idLeft: "mempty <> a = a",
	idRight: "a <> mempty = a",
};
const COMMUTATIVE = { comm: "a <> b = b <> a" };
const RETRACT = { parsePrint: "parse . print = Right" };

export const STRUCTURES = {
	Semigroup: {
		operations: ["<>"],
		signature: "(<>) :: a -> a -> a",
		laws: SEMIGROUP,
		use: "fold a nonempty list in any grouping",
	},
	Monoid: {
		operations: ["<>", "mempty"],
		signature: "(<>) :: a -> a -> a; mempty :: a",
		laws: MONOID,
		use: "fold any list in chunks",
	},
	CommutativeMonoid: {
		operations: ["<>", "mempty"],
		signature: "(<>) :: a -> a -> a; mempty :: a",
		laws: { ...MONOID, ...COMMUTATIVE },
		use: "fold results that arrive in any order",
	},
	Semilattice: {
		operations: ["<>"],
		signature: "(<>) :: a -> a -> a",
		laws: { ...SEMIGROUP, ...COMMUTATIVE, idem: "a <> a = a" },
		use: "combine under reorder, retry and duplicate delivery",
	},
	MonoidHomomorphism: {
		operations: ["h"],
		signature: "h :: m -> n",
		laws: {
			mapEmpty: "h mempty = mempty",
			mapAppend: "h (a <> b) = h a <> h b",
		},
		use: "summarize each part, then combine the summaries",
	},
	Functor: {
		operations: ["fmap"],
		signature: "fmap :: (a -> b) -> f a -> f b",
		laws: {
			mapId: "fmap id = id",
			mapCompose: "fmap (g . f) = fmap g . fmap f",
		},
		use: "change the values and keep the shape",
	},
	Applicative: {
		operations: ["pure", "<*>"],
		signature: "pure :: a -> f a; (<*>) :: f (a -> b) -> f a -> f b",
		laws: {
			apId: "pure id <*> v = v",
			apHomomorphism: "pure f <*> pure x = pure (f x)",
			apInterchange: "u <*> pure y = pure ($ y) <*> u",
			apCompose: "pure (.) <*> u <*> v <*> w = u <*> (v <*> w)",
		},
		use: "combine steps that do not read each other, such as all errors of a form",
	},
	Monad: {
		operations: ["pure", ">>="],
		signature: "pure :: a -> m a; (>>=) :: m a -> (a -> m b) -> m b",
		laws: {
			bindLeft: "pure a >>= f = f a",
			bindRight: "m >>= pure = m",
			bindAssoc: "(m >>= f) >>= g = m >>= (\\a -> f a >>= g)",
		},
		use: "chain steps where the next reads the last, as f >=> g",
	},
	NaturalTransformation: {
		operations: ["eta"],
		signature: "eta :: f a -> g a",
		laws: { natural: "eta . fmap f = fmap f . eta" },
		use: "change the container and never look at the values",
	},
	Retract: {
		operations: ["print", "parse"],
		signature: "print :: a -> s; parse :: s -> Either e a",
		laws: RETRACT,
		use: "a codec that accepts more text than it prints",
	},
	Iso: {
		operations: ["print", "parse"],
		signature: "print :: a -> s; parse :: s -> Either e a",
		laws: { ...RETRACT, printParse: "parse s = Right a => print a = s" },
		use: "a codec with exactly one text for each value",
	},
	Lens: {
		operations: ["get", "set"],
		signature: "get :: s -> a; set :: s -> a -> s",
		laws: {
			getSet: "set s (get s) = s",
			setGet: "get (set s a) = a",
			setSet: "set (set s a) b = set s b",
		},
		use: "read and replace one field of a product",
	},
	Prism: {
		operations: ["preview", "review"],
		signature: "preview :: s -> Maybe a; review :: a -> s",
		laws: {
			reviewPreview: "preview (review a) = Just a",
			previewReview: "preview s = Just a => review a = s",
		},
		use: "match and build one case of a sum",
	},
	Idempotent: {
		operations: ["n"],
		signature: "n :: a -> a",
		laws: { idem: "n . n = n" },
		use: "normalize, or run a step again after a retry",
	},
	TotalOrder: {
		operations: ["<="],
		signature: "(<=) :: a -> a -> Bool",
		laws: {
			total: "a <= b || b <= a",
			antisym: "a <= b && b <= a => a = b",
			trans: "a <= b && b <= c => a <= c",
		},
		use: "sort",
	},
	Catamorphism: {
		operations: ["cata"],
		signature: "cata :: (f a -> a) -> Fix f -> a",
		laws: { fold: "cata alg . In = alg . fmap (cata alg)" },
		use: "fold a recursive type, one case for each constructor",
	},
	Coalgebra: {
		operations: ["step"],
		signature: "step :: s -> e -> Either refusal s",
		laws: { conforms: "fmap abs . step s = stepModel (abs s)" },
		use: "a state machine, checked against its model on each reachable step",
	},
} as const satisfies Readonly<Record<string, Structure>>;

export type StructureName = keyof typeof STRUCTURES;

export function isStructure(name: string): name is StructureName {
	return Object.hasOwn(STRUCTURES, name);
}

export const STRUCTURE_NAMES: readonly StructureName[] =
	Object.keys(STRUCTURES).filter(isStructure);

export function operationsOf(name: string): readonly string[] {
	return isStructure(name) ? STRUCTURES[name].operations : [];
}

export function lawsOf(name: string): readonly string[] {
	return isStructure(name) ? Object.keys(STRUCTURES[name].laws) : [];
}

export function structureTable(): string {
	return STRUCTURE_NAMES.map((name) => {
		const { signature, laws, use }: Structure = STRUCTURES[name];
		const equations = Object.entries(laws).map(
			([law, equation]) => `  ${law}: ${equation}`,
		);
		return [`${name}: ${use}`, `  ${signature}`, ...equations].join("\n");
	}).join("\n");
}
