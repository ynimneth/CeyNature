# Naturally Extraordinary V1.0 • private release candidate

Proposed version v1.0.0-rc.1. Root package remains 0.1.0. This is a proposed Git release label only. No tag, push, merge or release created. Source branch dev, base 6980a83c67699613ec946de609cf556a306a5661. Keep origin ynimneth/CeyNature private. Check owner account, repository visibility, collaborators, branch rules, Actions secrets and automatic deployment hooks independently before any push. Local origin/dev tracking is not evidence of current GitHub visibility.

## Evidence and selection

- Previous Windows evidence includes 50 selected checks and 22 disposable database cases, four migrations and coordinated recovery. No database tests or retained cluster activity in this review. No environment credentials, manual media or verification directory accessed. LKR 0.
- All 180 original release hashes matched, including application source, three brand variants, 34 photographs, four migrations and root dependency lock. Neither lockfile has a tracked change. No production application, UI, permissions, migration or package edits in this phase. Publication is still OWNER-only and PRELAUNCH true is mandatory in hosted mode. Rechecked public-status predicates and absence of a catalog fallback. No content release.
- Two isolated Windows copies used existing installed dependencies through ancestor resolution. The first omitted 11 static showcase inputs. The second omitted another 13 tests and development inputs, leaving 156 files. In both, npm.cmd run db:generate and npm.cmd run build exited 0. The first smoke attempt under node_modules failed because Node disallows stripping TypeScript there. Calling the matching original script with the reduced working directory via node ../../../scripts/check-production.ts exited 0 for both. Final smoke verified 22 shells, 41 assets, 17 misses, protected reads and writes, 11 commercial POST denials, headers, health and unavailable readiness. No clean Linux install claimed.
- The shared pages/ShowcaseViews.tsx is used by the full-stack routes and stays. frontend/src/showcase, frontend/public-site and review-only scripts stay local. The legacy tracked frontend/src/data/content.ts, its test and backend/prisma/seed.ts are not in the cloud package. The root npm scripts retain references to local review utilities. Do not use build:public, preview:public or db:seed from this release. No production dependency on them was observed.
- Reduced-build CSS omitted only the .static positioning utility relative to existing output. Associated hashed chunks changed. No page source changed. Recheck browser visuals before release. The emitted 34 WebPs and two PNGs match existing files by bytes. No source maps, sample descriptions or article excerpts, old CT-001 description marker, database URL marker or private storage markers detected in the reviewed JS. This does not certify all runtime content.
- Screened Git tracked and nonignored paths and readable text for private key, common token, URL credential, local path and backup markers. Connection-shaped values were the existing .env.example template and synthetic production-env test. No live key or dump pattern found. Exclude local path-bearing operational evidence, screenshots and review materials from delivery. Prior OCR was screening only. Hold all 144 screenshots. No Git history purge or complete secret certification. Human staged-diff and asset-rights review remain mandatory. Do not transfer the local verification root, generated folders or backups.
- The manifest (local FINAL_RELEASE_STAGING_MANIFEST.md) separates changed-path decisions from cloud build inputs. A held tracked change leaves its old version in the eventual Git tree. Private source tests are permitted in the proposed Git diff only. Never upload the repository wholesale as the cloud context. Use the explicit cloud allowlist, including unchanged sources and approved migrations, without .git or synthetic datasets. The file freeze is local evidence, not an immutable commit.

## Future PowerShell commands • each mutation requires separate owner authorization

Before branch creation, inspect git status -sb and git diff, ensure expected local base and empty index. Verify no branch collision. Do not run on an unexpectedly changed tree. Review the manifest digest out of band. Run from root in the same shell. These are instructions only.

~~~powershell
$ErrorActionPreference = 'Stop'
$base = '6980a83c67699613ec946de609cf556a306a5661'
$branch = 'release/naturally-extraordinary-v1-rc1'
if ((git branch --show-current) -ne 'dev' -or (git rev-parse HEAD) -ne $base) { throw 'Unexpected base' }
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) { throw 'Index not empty' }
$manifest = Get-Content -Encoding UTF8 docs/FINAL_RELEASE_STAGING_MANIFEST.md
$stage = @($manifest | Where-Object { $_ -match '^STAGE [a-f0-9]{64}  ' })
if (!$stage.Count) { throw 'Missing allowlist' }
$paths = foreach ($entry in $stage) {
  $path = $entry.Substring(72)
  if ((Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash -ne $entry.Substring(6,64)) { throw "Changed file $path" }
  $path
}
git switch -c $branch $base
if ($LASTEXITCODE) { throw 'Stop on branch error' }
git --literal-pathspecs add -- $paths
if ($LASTEXITCODE) { throw 'Stop on staging error' }
$actual = @(git diff --cached --name-only)
if ($LASTEXITCODE -or (Compare-Object $paths $actual -CaseSensitive)) { throw 'Wrong staged set' }
git diff --cached --check
if ($LASTEXITCODE) { throw 'Whitespace review required' }
git diff --cached --stat
git diff --cached
~~~

Stop for explicit commit approval after reviewing every staged hunk and any line ending conversion. Keep held changes intact. Confirm the same staged digest and branch immediately before commit. No blanket staging.

~~~powershell
git commit -m "Prepare Naturally Extraordinary V1.0 RC1 for controlled PRELAUNCH verification"
if ($LASTEXITCODE) { throw 'Commit failed' }
git rev-parse HEAD
git status -sb
~~~

Stop for explicit push authorization on that SHA. Verify exact private origin and that remote branch does not exist. No forced push.

~~~powershell
git push --set-upstream origin release/naturally-extraordinary-v1-rc1
if ($LASTEXITCODE) { throw 'Push failed' }
git ls-remote --heads origin refs/heads/release/naturally-extraordinary-v1-rc1
~~~

Compare returned SHA with approved commit. No merge or tag. The base is a source rollback reference only. Leave dev unchanged. For a faulty pushed revision freeze promotion, request a reviewed revert on the release branch and never reset the working tree. If no signed deployable baseline exists, keep service offline. No database downgrade.

## Future filtered transfer

After distinct transfer authorization, select only CLOUD rows from the manifest and verify their original local hashes. From a reviewed clean commit produce a source archive outside the repository with git archive --format=tar --output=<new-private-path> <approved-sha> -- <exact-cloud-paths>. Do not include the archive in Git. Validate every archive path against the list and recompute raw SHA-256 on extraction. Windows core.autocrlf is enabled. Compare Git-normalized text separately from local bytes, inspect any differences, require exact binary and migration hashes and reapprove a changed archive before transfer. Record archive digest. If the provider cannot ingest filtered inputs with secrets isolated from build, do not grant full repository access. Require a separately reviewed private artifact pipeline.
