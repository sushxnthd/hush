# Hush launch checklist

Updated 15 December 2026. The [browser workspace](https://sushxnthd.github.io/hush/app/) is open for early access. The local runtime is a release candidate. Use sample or disposable records for evaluation. A Pages deployment can succeed while the [release gate](https://github.com/sushxnthd/hush/actions/workflows/production-readiness.yml) is blocked.

## Decisions for the project owner

1. Set the public support route, name an incident lead, define response expectations and escalation, and approve current privacy, terms and support text with a qualified reviewer. Confirm the confidential reporting route works.
2. For native connectors, register a production Google desktop OAuth client and a GitHub App with device flow. Use dedicated test accounts and a disposable repository. Configure `HUSH_GOOGLE_CLIENT_ID` and `HUSH_GITHUB_CLIENT_ID` for the local runtime. Keep tokens, signing material and any secrets out of Pages, issues and git. The browser workspace needs neither provider.
3. Arrange access to Windows signing, Apple Developer ID signing and macOS notarization, plus clean devices for install and recovery tests. Assign independent security and research reviewers. Record their identity, organization and scope.
4. Choose a dedicated origin before recommending sensitive storage. Other apps hosted under the same scheme, host and port share a browser storage origin even when paths differ. Before any origin change, have existing users export encrypted backups and verify restore on the destination. Keep the original accessible until migration is validated.

## Candidate verification

Pin one clean commit, record its full SHA and use Node 22 or newer. Run `npm run site:build`, `npm run site:verify`, `npm test` and `npm run prod:report`. With Chrome installed and Playwright available to Node, run `node qa/public.cjs` and `node qa/workspace.cjs`. The browser tests use synthetic data. Add manual Safari, Firefox, real phone and assistive technology coverage. Check a returning user can still unlock and restore a pre-update backup.

The table lists all 15 records under [release/attestations](release/attestations). Append `.json` to the record names. Read the latest gate output for current results.

| Domain | Records | Completion criteria |
| --- | --- | --- |
| Privacy | privacy-reproduction | An independent reviewer follows the [frozen protocol](research/pcc-v2/REPRODUCE.md), retains seeds and redacted results, and reports differences. Keep experimental retrieval separate from manually reviewed browser prompts. |
| Local keys | platform-keystore | Verify packaged Windows DPAPI, macOS Keychain and Linux Secret Service with no plaintext fallback. Collect fresh [workflow artifacts](.github/workflows/platform-keystore.yml). |
| Provider access | google-oauth-production, github-app-production | Verify production registration, minimum permissions, revocation and reauthorization in each provider. Record consent and results without credentials. |
| Real actions | real-actions-e2e | With disposable accounts, test allowed, denied and revoked Gmail, Calendar and GitHub operations. Confirm each outcome at the provider and retain redacted receipts. |
| Reliability | reliability-soak | Use the procedure below. Retain a complete report pinned to the candidate. |
| Recovery | recovery-drill | Use the [cross-machine drill](.github/workflows/cross-machine-recovery.yml). Transfer ciphertext only, restore on fresh machines and verify integrity. Also test browser backup, wrong passphrase and interrupted restore. |
| Accessibility | accessibility-usability | Validate keyboard, screen reader, focus order, contrast, zoom, first use, storage failure and recovery. Record devices, issues, fixes and retest results. |
| Distribution | distribution-signing, update-rollback, sbom-checksums | Sign Windows and macOS builds and verify Apple notarization. Test install, failed update and rollback on clean machines. Verify checksums and software bill of materials against final signed artifacts. [Portable CI](.github/workflows/release-candidate.yml) alone cannot establish signing. |
| Security | security-review | Independent review of browser storage and origin isolation, native permissions, provider credentials and recovery. Resolve findings and document retests. |
| Validation and operations | independent-reproduction, legal-support-surface, incident-drill | Independent scientific reproduction with limitations. Compare deployed policies and support routes with the candidate. Name the incident lead, exercise notification and rollback, and retain a timeline and outcomes. |

## Durability run

Use an isolated, always-on machine with a clean checkout of the pinned candidate. Use only the synthetic fixture. Keep it awake for at least 72 hours. A short CI smoke run cannot satisfy this requirement. In PowerShell run

```powershell
git rev-parse HEAD
$env:HUSH_SOAK_DURATION_MS = '259200000'
$env:HUSH_SOAK_REQUIRE_FULL_DURATION = '1'
$env:HUSH_SOAK_PAUSE_MS = '15000'
npm run ops:soak
```

Verify `dist/evidence/soak.json` has the matching commit, a pass, at least 259200000 ms each of active and wall time, at least 20 crashes, all 20 write boundaries covered and `full72HourSatisfied` true. Retain the report before rebuilding. This simulates process termination, not physical power loss.

## Release decision

Use [the validator](src/release-evidence.js) and [the gate](scripts/production-readiness.mjs) for required fields. Record the measured commit, issue time, evidence summary, HTTPS evidence links, scope and limitations. Include SHA-256 digests, artifact URLs and expiry for artifact-backed checks, and named reviewers and organizations for independent work. Archive reports securely before temporary CI links expire. Never publish private logs or relabel a prior run.

Run `npm run prod:gate` after recording the evidence. Require all ten domains and a human check of evidence authenticity, source coverage, legal adequacy and reviewer independence. Repeat affected checks after changes. Authorize a general release only after those reviews.
