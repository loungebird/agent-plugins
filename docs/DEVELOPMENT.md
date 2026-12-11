# Maintainer guide

## Setup and validation

Install Node.js 24 or later and Python 3.9 or later. No local service credentials or dependency installation is needed. Run `bash scripts/setup.sh` in each checkout. Codex setup and Claude SessionStart and EnterWorktree hooks call the same checkout-local command. The Claude hook ignores unrelated repositories.

Run the checks from the repository root:

```sh
node scripts/openai-plugin.cjs check
node scripts/openai-plugin.cjs pack /tmp/loungebird-openai.zip
node scripts/openai-plugin.cjs check /tmp/loungebird-openai.zip
node --test scripts/tests/*.test.cjs
for file in scripts/*.cjs scripts/tests/*.cjs; do node --check "$file"; done
python3 -c "import ast, pathlib; ast.parse(pathlib.Path('scripts/openai-plugin-zip.py').read_text())"
for file in scripts/setup.sh .claude/hooks/worktree-setup.sh; do bash -n "$file"; done
actionlint -ignore 'unexpected key "queue"' .github/workflows/*.yml
```

Actionlint 1.7.12 does not recognize GitHub Actions’ `queue: max` syntax; the narrow ignore keeps all other lint diagnostics enabled.

The archive contains the four allowlisted files at its root and is reproducible. Keep generated archives outside the checkout. Pull requests to main, pushes to main, and release candidates run the same validation.

## Versions and releases

Each platform manifest at `<platform>/plugin.json` contributes a version to the release inventory. Dispatch the Version Bump workflow on main with a strictly increasing bare `X.Y.Z`; it updates all manifests and opens a PR for normal review and checks. The workflow uses a GitHub App installed or authorized for this repository with contents and pull requests write permissions. The existing organization Actions secrets `APP_ID` and `APP_PRIVATE_KEY` supply its credentials; maintainers should confirm access if the workflow cannot authenticate.

After merging the bump, dispatch Release on main to validate and package without publishing. For an authorized release, push a bare `X.Y.Z` tag pointing to a commit on main. The release gate checks every manifest, main ancestry and the current remote tag, and checks again immediately before publication. The release includes generated notes and `loungebird-openai-<version>.zip`. Upload and submission to OpenAI are separate manual actions.

## OpenAI submission

Update release notes in `openai/plugin.json`. The ZIP supplies five positive cases and three negative cases. Before submission, record a walkthrough in ChatGPT showing eligibility, current occupancy, a historical reading and a forecast. Supply a reviewer-accessible video URL in the portal or `extensions.com.openai.review.demo_recording_url`, then confirm the portal shows the imported cases and current MCP scan. Domain verification is maintained in the MCP service guide.

## ChatGPT smoke checks

Test the updated package in a fresh chat. If testing a custom MCP connection after changing server metadata, refresh the connection and confirm all four tools are enabled. Try the examples with Loungebird selected, then without selecting it to check discovery.

| Prompt | Expected behavior |
| --- | --- |
| Which Club Lounge at Heathrow T5 is quieter, North or South? | Match and compare North and South only. Use percentages from comparable readings and call out missing data. |
| I'm BA Silver flying Economy. Which lounge should I visit? | Pass membership level 2 and ticket class 0. Compare eligible Club Lounges by hours, closures, and occupancy. |
| I'm BA Gold flying First. Which lounge should I visit? | Pass membership level 3 and ticket class 3. Include the Concorde Room when evaluating eligible options at Terminal 5. |
| Which business class lounge should I head to before my flight tomorrow? | Ask about lounge access and visit time as needed, or give an occupancy comparison conditional on entry eligibility. |
| How busy was South Club Lounge yesterday at 14:30? | Match South Club Lounge and use observed history for 14:30 local time. If there is a reading, give its actual observation time. |
| How busy will the Concorde Room be at 17:00 tomorrow? | Match Concorde Room and check the forecast for 17:00 local time. Label the estimate or report a closure or missing forecast. |
