"""Counts from the scanners of a warehouse."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Count:
    scanner: str
    sku: str
    seq: int
    count: int
