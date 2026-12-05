#!/usr/bin/env sh
# List every scenario of the specs with whether something shows it holds.
#
#   trace.sh [<specs> <tests>]   print "<ID> <status> <source>" per scenario
#
# Reads <specs>/*/spec.md (not _template) and runs <tests>/*_test.sh with sh;
# the defaults are docs/specs and scripts/tests of this repository.
# Spec and test files are read in byte order (LC_ALL=C sort, the system's
# sort where command -p finds one, so not Windows' sort.exe), whatever the
# locale. Status: tested (a test file exits 0 and prints "ok <ID>:"),
# evidence or not-yet (a "**Verified by:**" paragraph under the scenario: that
# line and the lines after it up to a blank line, heading, fence or another
# Verified by line, joined with one space), failing, uncovered.
# The source is "-" when there is none. Exit 1 when a scenario is uncovered or
# failing, a test file exits non-zero, a heading of any level is found whose
# text starts with "scenario" in any case, not followed by a lowercase letter,
# unless it starts exactly "#### Scenario <ID>:" or with the word "scenarios"
# in any case, followed by a non-letter or the end,
# or two headings share an ID, or a test prints a FAIL line; exit 2 on a
# usage error, a path that is not a folder or cannot be read, a run with
# no arguments from inside a test trace.sh started, or a run of a tests
# folder that a run above it is already running. TRACE_RUNNING holds those
# folders (physical paths), one per line, compared as folders (test -ef), not
# as text; a folder path that holds a newline is not supported. The rules are
# in docs/specs/traceability/spec.md; scripts/tests/trace_test.sh checks them.

set -eu

. "$(dirname "$0")/lib.sh"

case $# in
  0) if [ -n "${TRACE_RUNNING:-}" ]; then
       echo "trace.sh: already running the tests; a test must pass folders" >&2
       exit 2
     fi
     ROOT=$(dirname "$0")/..
     SPECS=$ROOT/docs/specs
     TESTS=$ROOT/scripts/tests ;;
  2) SPECS=$1
     TESTS=$2 ;;
  *) usage >&2 ;;
esac

for d in "$SPECS" "$TESTS"; do
  if [ ! -d "$d" ]; then
    echo "trace.sh: not a folder: $d" >&2
    exit 2
  fi
  # A folder that cannot be listed or entered would read as one with no
  # spec or test files.
  if [ ! -r "$d" ] || ! (CDPATH= cd -P -- "$d") 2> /dev/null; then
    echo "trace.sh: cannot read: $d" >&2
    exit 2
  fi
done

TESTS_PHYS=$(CDPATH= cd -P -- "$TESTS" && pwd -P)
# A folder is compared by identity (test -ef), not by its spelling, so a path
# in another letter case on a case-insensitive filesystem is caught too.
while IFS= read -r p; do
  if [ -n "$p" ] && [ "$p" -ef "$TESTS_PHYS" ]; then
    echo "trace.sh: already running the tests in $p" >&2
    exit 2
  fi
done <<EOF
${TRACE_RUNNING:-}
EOF
RUNNING=${TRACE_RUNNING:+$TRACE_RUNNING
}$TESTS_PHYS

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
trap 'exit 130' INT TERM
: > "$WORK/records"
BAD=0

# lib.sh turned globbing off; the two loops below need it.
set +f

# Records, in file and heading order: "S<TAB>ID<TAB>file:line" per scenario
# heading; "V<TAB>file:line<TAB>text" for the first non-empty Verified by
# paragraph under the heading at file:line (its lines joined with one space);
# "M<TAB>file:line<TAB>text" per heading whose text starts with "scenario" in
# any case, not followed by a lowercase letter, unless it starts exactly
# "#### Scenario <ID>:" or with the word "scenarios" in any case, followed by
# a non-letter or the end; "U<TAB>file:line"
# per code block still open at the end of its file. Fences and headings may be
# indented up to three spaces, as in Markdown. A fence closes only on the
# same character, at least as many times; a backtick run with a backtick
# after it is inline code, not a fence. A heading is #s and a space. A
# paragraph ends at a blank line, a heading, a fence, another Verified by
# line or the end of the file.
# The files are taken in byte order, not in the glob order of the locale,
# with the system's sort (command -p), not one that comes first on PATH such
# as Windows' sort.exe; where the system path has no sort, as on NixOS, the
# sort on PATH.
if (command -p sort < /dev/null) > /dev/null 2>&1; then
  csort() { LC_ALL=C command -p sort; }
else
  csort() { LC_ALL=C sort; }
fi
for f in "$SPECS"/*/spec.md; do
  [ -e "$f" ] || continue
  case $f in */_template/spec.md) continue ;; esac
  printf '%s\n' "$f"
done | csort > "$WORK/speclist"
while IFS= read -r f; do
  LC_ALL=C awk '
    function flush() {
      if (para && ptext != "" && !(pcur in seen)) {
        seen[pcur] = 1
        print "V\t" pcur "\t" ptext
      }
      para = 0
      ptext = ""
    }
    function add(s) {
      sub(/^[ \t]+/, "", s)
      sub(/[ \t]+$/, "", s)
      if (s == "") return
      ptext = (ptext == "") ? s : ptext " " s
    }
    { sub(/\r$/, "")
      match($0, /^ */)
      l = (RLENGTH <= 3) ? substr($0, RLENGTH + 1) : "" }
    fence {
      if (l ~ /^(```|~~~)/) {
        c = substr(l, 1, 1)
        n = 0
        while (substr(l, n + 1, 1) == c) n++
        rest = substr(l, n + 1)
        if (c == fc && n >= fl && rest ~ /^[ \t]*$/) fence = 0
      }
      next
    }
    l ~ /^(```|~~~)/ {
      c = substr(l, 1, 1)
      n = 0
      while (substr(l, n + 1, 1) == c) n++
      rest = substr(l, n + 1)
      if (!(c == "`" && index(rest, "`") > 0)) {
        flush()
        fence = 1; fc = c; fl = n; at = FILENAME ":" FNR
        next
      }
    }
    l ~ /^#+([ \t]|$)/ {
      flush()
      cur = ""
      h = l
      sub(/^#+[ \t]*/, "", h)
      if (match(l, /^#### Scenario [A-Z]+-[0-9]+\.[0-9]+:/)) {
        cur = FILENAME ":" FNR
        print "S\t" substr(l, 15, RLENGTH - 15) "\t" cur
      } else if (tolower(substr(h, 1, 8)) == "scenario" && substr(h, 9, 1) !~ /[a-z]/ && tolower(h) !~ /^scenarios([^a-z]|$)/) {
        print "M\t" FILENAME ":" FNR "\t" l
      }
      next
    }
    para && index($0, "**Verified by:**") == 1 { flush() }
    para {
      if ($0 ~ /^[ \t]*$/) flush()
      else add($0)
      next
    }
    cur != "" && index($0, "**Verified by:**") == 1 {
      para = 1; pcur = cur
      add(substr($0, 17))
    }
    END { flush(); if (fence) print "U\t" at }
  ' "$f" >> "$WORK/records"
done < "$WORK/speclist"

# Check records "R<TAB>file<TAB>exit<TAB>ok|FAIL<TAB>ID", one per check line.
# Test files run in byte order; each sees the tests folders being run, its own
# included, in TRACE_RUNNING.
for f in "$TESTS"/*_test.sh; do
  [ -e "$f" ] || continue
  printf '%s\n' "$f"
done | csort > "$WORK/testlist"
while IFS= read -r f; do
  st=0
  TRACE_RUNNING=$RUNNING sh "$f" > "$WORK/out" 2> "$WORK/err" < /dev/null || st=$?
  if [ "$st" -ne 0 ]; then
    BAD=1
    echo "trace.sh: $(basename "$f") exited $st" >&2
    tail -n 5 "$WORK/err" | sed 's/^/  /' >&2
  elif grep -q '^FAIL' "$WORK/out"; then
    BAD=1
    echo "trace.sh: $(basename "$f") printed a FAIL line but exited 0" >&2
  fi
  awk -v base="$(basename "$f")" -v st="$st" '
    { sub(/\r$/, "") }
    /^ok +[A-Z]+-[0-9]+\.[0-9]+:/ {
      match($0, /[A-Z]+-[0-9]+\.[0-9]+:/)
      print "R\t" base "\t" st "\tok\t" substr($0, RSTART, RLENGTH - 1)
    }
    /^FAIL +[A-Z]+-[0-9]+\.[0-9]+:/ {
      match($0, /[A-Z]+-[0-9]+\.[0-9]+:/)
      print "R\t" base "\t" st "\tFAIL\t" substr($0, RSTART, RLENGTH - 1)
    }
  ' "$WORK/out" >> "$WORK/records"
done < "$WORK/testlist"

# Combine: order and text from the S and V records, checks from the R records.
awk -F'\t' '
  $1 == "S" { n++; ids[n] = $2; locs[n] = $3; next }
  $1 == "V" { vb[$2] = substr($0, length($2) + 4); has[$2] = 1; next }
  $1 == "R" {
    bad = ($4 == "FAIL" || $3 != 0)
    if (bad && !($5 in failing)) failing[$5] = $2
    if (!bad && !($5 in tested)) tested[$5] = $2
  }
  END {
    for (i = 1; i <= n; i++) {
      id = ids[i]
      if (id in failing)     { s = "failing";  src = failing[id] }
      else if (id in tested) { s = "tested";   src = tested[id] }
      else if (locs[i] in has) {
        t = vb[locs[i]]
        if (tolower(t) ~ /^not yet([ \t:]|$)/) {
          s = "not-yet"
          src = substr(t, 8)
          sub(/^[ \t]*:?/, "", src)
          sub(/^[ \t]+/, "", src)
          sub(/[ \t]+$/, "", src)
          if (src == "") src = "-"
        } else if (t ~ /\[[^]]+\]\([^)]+\)/) { s = "evidence"; src = t }
        else { s = "uncovered"; src = "-" }
      } else { s = "uncovered"; src = "-" }
      print id " " s " " src
    }
  }
' "$WORK/records" > "$WORK/lines"

cat "$WORK/lines"
TAB=$(printf '\t')
while IFS=$TAB read -r kind loc text; do
  case $kind in
    M) echo "trace.sh: $loc: not a scenario heading: $text" >&2 ;;
    U) echo "trace.sh: $loc: code block not closed" >&2 ;;
    *) continue ;;
  esac
  BAD=1
done < "$WORK/records"
awk -F'\t' '
  $1 == "S" {
    if ($2 in at) print "trace.sh: " $3 ": duplicate scenario ID " $2 ", first at " at[$2]
    else at[$2] = $3
  }
' "$WORK/records" > "$WORK/dups"
if [ -s "$WORK/dups" ]; then
  cat "$WORK/dups" >&2
  BAD=1
fi
if grep -Eq '^[^ ]+ (uncovered|failing) ' "$WORK/lines"; then
  BAD=1
fi
exit "$BAD"
