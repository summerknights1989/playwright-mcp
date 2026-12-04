#!/usr/bin/env python3
"""Helpers for the W7 patch (build 29 -> 30): the same anchored Patch as w4lib.py / w5lib.py, plus
replace_span (from a line that starts with `start` through the line that starts with `end`, both
included). Every anchor must still match exactly one line, so the script refuses to run on a build it
does not recognise.
"""
from w5lib import Patch as _Patch


class Patch(_Patch):
    def find(self, prefix, after=None):
        """W7: with `after`, the anchor itself must be unique and the FIRST line after it that starts
        with `prefix` is the one (the W4/W5 Patch wants a unique match among all later lines)."""
        idx = [i for i, l in enumerate(self.lines) if l.startswith(prefix)]
        if after is None:
            if len(idx) != 1:
                raise SystemExit(f'anchor {prefix!r} matched {len(idx)} lines')
            return idx[0]
        a = _Patch.find(self, after)
        nxt = [i for i in idx if i > a]
        if not nxt:
            raise SystemExit(f'no line after {after!r} starts with {prefix!r}')
        return nxt[0]

    def replace_block(self, prefix, count, text, **win):
        """Replace the anchor line and the `count - 1` lines after it."""
        i = self.find(prefix, **win)
        self.lines[i:i + count] = text.split('\n')

    def replace_span(self, start_prefix, end_prefix, text, **win):
        """Replace from the anchor line through the next line that starts with `end_prefix` (included)."""
        i = self.find(start_prefix, **win)
        j = next((k for k in range(i + 1, len(self.lines)) if self.lines[k].startswith(end_prefix)), None)
        if j is None:
            raise SystemExit(f'no line after {start_prefix!r} starts with {end_prefix!r}')
        self.lines[i:j + 1] = text.split('\n')
