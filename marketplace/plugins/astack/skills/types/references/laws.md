# Laws that run

`astack check laws --structures` prints each structure with its signature, its equations and its use.
`astack check laws` runs each test on the real code, then with a planted bug that the test must catch.

## Steps

1. Pick the weakest structure that gives the caller what it needs.
2. Write one property test for each equation, against the real function. Generate the values that break it: ties, zero, empty, duplicates, fractions, and text in another form.
3. Add one example with a literal result. A wrong function can still be lawful.
4. Add the instance to `.astack/laws.json` when the repo uses astack. Give each law a `break` that violates that law.
5. When a law fails, change the data first. A sum of floats is not associative, so keep integer minor units. An average is not a monoid, so keep the sum and the count. "Latest wins" is not commutative until a tie has a rule.

```json
{
  "version": 1,
  "instances": [{
    "name": "UsageMonoid",
    "structure": "Monoid",
    "module": "src/usage.ts",
    "operations": { "<>": "addUsage", "mempty": "emptyUsage" },
    "laws": {
      "assoc": { "test": "tests/usage.test.ts", "name": "usage is associative", "break": { "from": "a.calls + b.calls", "to": "a.calls - b.calls" } },
      "idLeft": { "test": "tests/usage.test.ts", "name": "empty usage is the identity", "break": { "from": "calls: 0", "to": "calls: 1" } },
      "idRight": { "test": "tests/usage.test.ts", "name": "empty usage is the identity", "break": { "from": "calls: 0", "to": "calls: 2" } }
    }
  }],
  "exempt": []
}
```

## One law in five languages

```ts
fc.assert(fc.property(usage, usage, usage, (a, b, c) => {
  expect(addUsage(addUsage(a, b), c)).toEqual(addUsage(a, addUsage(b, c)));
}));
```

```python
@given(usage, usage, usage)
def test_usage_is_associative(a, b, c):
    assert add(add(a, b), c) == add(a, add(b, c))
```

```rust
proptest! { #[test] fn usage_is_associative(a in usage(), b in usage(), c in usage()) {
    prop_assert_eq!(add(add(a, b), c), add(a, add(b, c)));
} }
```

```go
func TestUsageIsAssociative(t *testing.T) { rapid.Check(t, func(t *rapid.T) {
	a, b, c := usage.Draw(t, "a"), usage.Draw(t, "b"), usage.Draw(t, "c")
	if Add(Add(a, b), c) != Add(a, Add(b, c)) { t.Fatal(a, b, c) }
}) }
```

```swift
@Test(arguments: usages) func usageIsAssociative(a: Usage, b: Usage, c: Usage) {
  #expect(add(add(a, b), c) == add(a, add(b, c)))
}
```

Use `FastCheck` and `Arbitrary` from `effect` in an Effect repo.
A state machine is a `Coalgebra`. Its law is conformance with a model, and `docs/runbooks/formal-models.md` of the astack repo shows the test.
