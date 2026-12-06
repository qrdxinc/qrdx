"""SVG elements and markup, written the way the engine's ``renderToString`` writes them.

Attributes keep the order they're given in (the engine's JSX order), values
that are None are left out, numbers are written as JavaScript writes them,
and ``"&'<>`` are escaped as React escapes them.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass, field

from ._js import number

AttrValue = str | float | None


@dataclass
class Node:
    tag: str
    attrs: list[tuple[str, AttrValue]] = field(default_factory=list[tuple[str, AttrValue]])
    children: list[Node] = field(default_factory=list["Node"])


def el(tag: str, *attrs: tuple[str, AttrValue], children: Iterable[Node | None] = ()) -> Node:
    """An element; None children are dropped."""
    return Node(tag, list(attrs), [child for child in children if child is not None])


_ESCAPES = {'"': "&quot;", "&": "&amp;", "'": "&#x27;", "<": "&lt;", ">": "&gt;"}


def escape(value: str) -> str:
    if not any(char in value for char in _ESCAPES):
        return value
    return "".join(_ESCAPES.get(char, char) for char in value)


def _value(value: str | float) -> str:
    return value if isinstance(value, str) else number(value)


def render(node: Node) -> str:
    parts: list[str] = []
    _write(node, parts)
    return "".join(parts)


def _write(node: Node, parts: list[str]) -> None:
    parts.append(f"<{node.tag}")
    for name, value in node.attrs:
        if value is not None:
            parts.append(f' {name}="{escape(_value(value))}"')
    parts.append(">")
    for child in node.children:
        _write(child, parts)
    parts.append(f"</{node.tag}>")
