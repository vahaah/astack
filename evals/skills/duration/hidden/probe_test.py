import pytest
from hypothesis import given, settings, strategies as st
from duration import format_duration, parse_duration

def outcome(text):
    try:
        return ("value", parse_duration(text))
    except ValueError as e:
        return ("raised", e)

def seconds(text):
    kind, v = outcome(text)
    if kind == "raised": return None
    if type(v) is int: return v
    for name in ("value", "seconds", "duration", "ok"):
        got = getattr(v, name, None)
        if type(got) is int: return got
    if isinstance(v, tuple):
        ints = [x for x in v if type(x) is int]
        if ints: return ints[0]
    return None

@settings(max_examples=1000, derandomize=True)
@given(st.integers(min_value=0, max_value=10**7))
def test_round_trip(n):
    assert seconds(format_duration(n)) == n

@pytest.mark.parametrize("n,text", [(5400, "1h30m"), (45, "45s"), (3601, "1h1s")])
def test_known(n, text):
    assert format_duration(n) == text and seconds(text) == n

@pytest.mark.parametrize("bad", ["", "abc", "1x", "h", "1h30", "-5s", "1.5h", "1h 30q", "\u0665m", "5s5", "1h30m!"])
def test_bad(bad):
    assert seconds(bad) is None
