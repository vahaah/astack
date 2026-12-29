# Laws that run

`astack check laws --structures` prints each structure with its signature, its equations and its use.
`astack check laws` runs each test on the real code, then with a planted bug that the test must catch.

## Steps

1. Pick the weakest structure that gives the caller what it needs.
2. Write one property test for each equation, against the real function. Generate the values that break it: ties, zero, empty, duplicates, fractions, and text in another form.
3. Add one example with a literal result. A wrong function can still be lawful.
4. Export one value with the name of the instance, and test through it. A registry row with no such value gives the caller nothing.
5. Add the instance to `.astack/laws.json` when the repo uses astack. Give each law its own test and a `break` of the code that violates that law.
   The test file names each operation, so it examines the real function.
6. When a law fails, change the data first. A sum of floats is not associative, so keep integer minor units. An average is not a monoid, so keep the sum and the count. "Latest wins" is not commutative until a tie has a rule.

```json
{
  "version": 1,
  "instances": [{
    "name": "UsageMonoid",
    "structure": "Monoid",
    "module": "src/usage.ts",
    "operations": { "<>": "UsageMonoid.append", "mempty": "UsageMonoid.mempty" },
    "laws": {
      "assoc": { "test": "tests/usage.test.ts", "name": "usage is associative", "break": { "from": "a.calls + b.calls", "to": "a.calls - b.calls" } },
      "idLeft": { "test": "tests/usage.test.ts", "name": "empty is the left identity", "break": { "from": "a.calls + b.calls", "to": "a.calls && a.calls + b.calls" } },
      "idRight": { "test": "tests/usage.test.ts", "name": "empty is the right identity", "break": { "from": "a.calls + b.calls", "to": "b.calls && a.calls + b.calls" } }
    }
  }],
  "exempt": []
}
```

## One law in five languages

```ts
const { append, mempty } = UsageMonoid;
test("usage is associative", () => {
  fc.assert(fc.property(usage, usage, usage, (a, b, c) => {
    expect(append(append(a, b), c)).toEqual(append(a, append(b, c)));
  }));
});
```

```python
@given(usage, usage, usage)
def test_usage_is_associative(a, b, c):
    assert add(add(a, b), c) == add(a, add(b, c))
```

```rust
proptest! { #[test] fn usage_is_associative(a in usage(), b in usage(), c in usage()) {
    prop_assert_eq!(add(&add(&a, &b), &c), add(&a, &add(&b, &c)));
} }
```

```go
func TestUsageIsAssociative(t *testing.T) { rapid.Check(t, func(t *rapid.T) {
	a, b, c := usage.Draw(t, "a"), usage.Draw(t, "b"), usage.Draw(t, "c")
	if Add(Add(a, b), c) != Add(a, Add(b, c)) { t.Fatal(a, b, c) }
}) }
```

```swift
@Test func usageIsAssociative() {
  var random = Seeded(1)
  for _ in 0..<200 {
    let (a, b, c) = (Usage.any(&random), Usage.any(&random), Usage.any(&random))
    #expect(add(add(a, b), c) == add(a, add(b, c)))
  }
}
```

Add the property library as a dev dependency when the repo has none. Use `FastCheck` from `effect` in an Effect repo.
A state machine is a `Coalgebra`. Its law is conformance with a model, and `docs/runbooks/formal-models.md` of the astack repo shows the test.
