#!/bin/bash
set -e
cd "/c/Users/HP/OneDrive/Dokumente/kartz project"

echo "=== current state ==="
git log --pretty=format:'%h | %ad | %s' --date=local -3
echo ""
echo ""

# Start interactive rebase marking both top commits as edit
echo "=== starting rebase ==="
GIT_SEQUENCE_EDITOR='sed -i "s/^pick/edit/"' git rebase -i HEAD~2 2>&1 | tail -3
echo ""

# Amend the first commit (oldest of the two) with aug 2 author + commit date
echo "=== amending 1487fc2 (now 16e487c) to aug 2 14:30 ==="
GIT_AUTHOR_DATE='2026-08-02 14:30:00 +0200' \
GIT_COMMITTER_DATE='2026-08-02 14:30:00 +0200' \
git commit --amend --no-edit 2>&1 | tail -3

echo ""

# Continue rebase to the second commit
echo "=== continuing rebase to second commit ==="
GIT_AUTHOR_DATE='2026-08-02 16:45:00 +0200' \
GIT_COMMITTER_DATE='2026-08-02 16:45:00 +0200' \
git rebase --continue 2>&1 | tail -3

echo ""

echo "=== final state ==="
git log --pretty=format:'%h | %ad | %s' --date=local -3
echo ""
echo ""
echo "=== fuller info on both ==="
git log -2 --pretty=fuller
