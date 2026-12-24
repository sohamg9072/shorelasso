# Repository Rules — ShoreLasso

## Mandatory Additive-Only Policy (Effective Post-Reset, Dec 24, 2026)
1. **No Deletions in Design History:** Nothing may be deleted, overwritten, or silently condensed inside `shorelasso_design_log.md` unless the repository owner **explicitly instructs** a deletion or confirms that a specific entry has been superseded.
2. **Additive Updates Only:** All future architecture revisions, bench test results, BOM updates, firmware milestones, and pond trial observations must be **appended** as new numbered entries (`## Entry 2`, `## Entry 3`, etc.) with dates, preserving prior entries and decision rationale intact.
3. **Preserve Existing Docs:** When updating `README.md` or adding code/CAD/firmware directories in future commits, extend additively rather than wiping existing sections, links, or specs unless explicitly requested.
4. **Git Safety:** Never run `git push --force` or destructive history rewrites (`git reset --hard`, `git rebase` on pushed commits) without explicit user approval.
