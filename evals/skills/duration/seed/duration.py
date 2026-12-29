"""Durations in the config files, such as "1h30m" or "45s"."""

UNITS = {"h": 3600, "m": 60, "s": 1}


def format_duration(seconds: int) -> str:
    parts = []
    for unit, size in UNITS.items():
        count, seconds = divmod(seconds, size)
        if count:
            parts.append(f"{count}{unit}")
    return "".join(parts)
