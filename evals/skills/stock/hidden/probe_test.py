import copy

from hypothesis import given, settings, strategies as st
from stock import Count, apply, empty, merge, total


def message(scanner, sku, seq):
    return Count(scanner, sku, seq, (seq * 7 + len(sku) + ord(scanner)) % 11)


counts = st.builds(message, st.sampled_from("abc"), st.sampled_from(["x", "yy"]), st.integers(0, 6))
lists = st.lists(counts, max_size=10)
often = settings(max_examples=500, derandomize=True)


def fold(messages, state=None):
    state = empty() if state is None else state
    for one in messages:
        state = apply(state, one)
    return state


def newest(messages, sku):
    best = {}
    for one in messages:
        if one.sku == sku and (one.scanner not in best or best[one.scanner].seq < one.seq):
            best[one.scanner] = one
    return sum(one.count for one in best.values())


@often
@given(lists)
def test_total(messages):
    for sku in ("x", "yy"):
        assert total(fold(messages), sku) == newest(messages, sku)


@often
@given(lists, st.randoms(use_true_random=False))
def test_any_order_and_twice(messages, random):
    again = messages + messages[: len(messages) // 2]
    random.shuffle(again)
    assert fold(again) == fold(messages)


@often
@given(lists, lists, lists)
def test_merge_is_a_join(a, b, c):
    x, y, z = fold(a), fold(b), fold(c)
    assert merge(x, y) == merge(y, x)
    assert merge(merge(x, y), z) == merge(x, merge(y, z))
    assert merge(x, x) == x
    assert merge(x, empty()) == x


@often
@given(lists, lists)
def test_merge_equals_one_replica(a, b):
    assert merge(fold(a), fold(b)) == fold(a + b)


@often
@given(lists, counts)
def test_old_states_stay(messages, one):
    state = fold(messages)
    before = copy.deepcopy(state)
    apply(state, one)
    merge(state, fold([one]))
    assert state == before
