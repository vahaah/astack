# Technical writing

Write so a tired engineer understands on the first read.
Apply the four layers below.
Three rules come before those layers.

- Remove a word when the sentence keeps its meaning without it.
- Use short everyday words, such as "use", "help" and "do". Keep a longer word only when you need its precision.
- When a rule makes a sentence worse, find another wording or keep the sentence. A mechanical result fails the task.

Use the vocabulary of the codebase.
Write the actual symbol, file, flag or command, not a synonym.
Use words that a developer says aloud. Do not invent jargon.
Define an established pattern when you first name it.

## Vary the rhythm

- Vary sentence length. Use a short sentence for emphasis and a longer one for a fact with its condition.
- Keep one thought in each sentence. Keep one long thought together when it stays clear.
- Vary the opening of consecutive sentences.
- In explanation, assess the trade-offs. Do not list options without a judgment.
- Name a concrete effect, such as "a column rename fails the build".

## Pick the mode first (Diátaxis)

Give each document one mode. Keep the modes separate.

- A tutorial teaches through visible action. Each step gives a visible result early. State the expected output.
- A how-to solves the task of a competent reader. Keep its steps on action, and link background elsewhere. Name the task, such as "How to calibrate the radar array".
- A reference gives facts for lookup, with no instructions or opinion. Mirror the structure of the thing that it describes. Generate it from code when you can.
- An explanation covers one bounded topic and starts from a concrete why question. It holds the design decisions, history, constraints, alternatives and opinion.

## Write sentences to the reader (Google developer style)

- Address the reader as "you" in the present tense. Use "will" only for an actual later event.
- Name the actor and the action, such as "the compiler checks".
- Write instructions as commands, such as "Click Submit".
- State the common case first. Put the exceptions after it.
- Keep buzzwords and "please" out of instructions. Keep "simply", "easy" and "quickly" out of procedures.
- Do not announce future support.
- Use descriptive link text, such as a page title. Never use "click here".
- Give each heading the main point. Use sentence case, one h1 and consecutive heading levels.
- Number a sequence. Use bullets for other lists. Introduce each list with a complete sentence, and keep its entries parallel.
- Format code as code. Bold UI element names. Use serial commas.

## Load statements one at a time (STE rules)

Use these conventions when the user or repo requests STE.

- Put a warning or a condition before its action, as in "To delete the document, click Delete."
- Keep articles. "Remove the backup file" is clearer than "Remove backup file".
- Use one word for one action in the whole document. Give each word one meaning.

## Prevent ambiguous readings (Global English)

- Put "only" and "not" next to the words they modify. "Only fails on growth" differs from "fails only on growth".
- Break a long noun string into a phrase that states the relation, such as "the script that checks the import budget".
- Give each pronoun one clear referent. Do not use "this" or "which" for a whole clause.
- Keep the verb in each parallel clause.
- Keep structural words such as "that".
- Repeat an article when it separates two objects, as in "the client and the host".
- Make the grouping of "and" and "or" clear with "both", "either" or an if-then form.
- Make parenthetical text grammatical. Do not form plurals with "(s)".
- Replace a slash in prose with explicit choices, such as "a, b, or both".
- Give each thing one name in the whole document. Keep correct existing wording when the meaning stays the same.
- Leave out idioms, colloquialisms, Latin abbreviations and metaphors.

## Voice and repo specifics

- Apply `write-docs` and its `unslop.md` catalog to each document. The catalog owns AI vocabulary, filler, hedging and formatting patterns.
- Apply every layer except Diátaxis to PR bodies and commit messages. Keep a PR body readable within one minute. Link long logs, SHA lists and metric tables rather than pasting them.
- Use the product's copy guidelines for UI strings. They are not documentation.
- Indent code snippets as the repo formatter or the language requires, otherwise with tabs. Use real paths. Verify every count and tree at the landing commit. Include the command that regenerates it.
