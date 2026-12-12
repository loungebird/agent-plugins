# Maintainer guide

## Setup and validation

Install Node.js 24 or later and Python 3.9 or later. No local service credentials are needed. Install Claude Code 2.1.332 for the directory validator: `npm install --global @anthropic-ai/claude-code@2.1.332`. Run `bash scripts/setup.sh` in each checkout. Codex setup and Claude SessionStart and EnterWorktree hooks call the same checkout-local command. The Claude hook ignores unrelated repositories.

Run the checks from the repository root:

```sh
node scripts/openai-plugin.cjs check
node scripts/openai-plugin.cjs pack /tmp/loungebird-openai.zip
node scripts/openai-plugin.cjs check /tmp/loungebird-openai.zip
node scripts/claude-plugin.cjs check
node scripts/claude-plugin.cjs pack /tmp/loungebird-claude.zip
node scripts/claude-plugin.cjs check /tmp/loungebird-claude.zip
claude plugin validate ./claude --strict --profile directory
node --test scripts/tests/*.test.cjs
for file in scripts/*.cjs scripts/tests/*.cjs; do node --check "$file"; done
python3 -c "import ast, pathlib; ast.parse(pathlib.Path('scripts/openai-plugin-zip.py').read_text())"
for file in scripts/setup.sh .claude/hooks/worktree-setup.sh; do bash -n "$file"; done
actionlint -ignore 'unexpected key "queue"' .github/workflows/*.yml
```

Actionlint 1.7.12 does not recognize GitHub Actions’ `queue: max` syntax; the narrow ignore keeps all other lint diagnostics enabled.

Each archive has a strict native layout and is reproducible. The OpenAI archive retains its four original files; the Claude archive contains its manifest, MCP configuration, README, license, icon and skill. Shared skill and icon bytes and manifest versions must match. Keep generated archives outside the checkout. Pull requests to main, pushes to main, and release candidates run the same validation.

## Versions and releases

The release inventory requires both `openai/plugin.json` and `claude/.claude-plugin/plugin.json`. Dispatch the Version Bump workflow on main with a strictly increasing bare `X.Y.Z`; it updates all manifests and opens a PR for normal review and checks. The workflow uses a GitHub App installed or authorized for this repository with contents and pull requests write permissions. The existing organization Actions secrets `APP_ID` and `APP_PRIVATE_KEY` supply its credentials; maintainers should confirm access if the workflow cannot authenticate.

After merging the bump, dispatch Release on main to validate and package without publishing. For an authorized release, push a bare `X.Y.Z` tag pointing to a commit on main. The release gate checks every manifest, main ancestry and the current remote tag, and checks again immediately before publication. The release includes generated notes and both `loungebird-openai-<version>.zip` and `loungebird-claude-<version>.zip`. Upload and submission to OpenAI are separate manual actions.

## OpenAI submission

Update release notes in `openai/plugin.json`. The ZIP supplies five positive cases and three negative cases. Before submission, record a walkthrough in ChatGPT showing eligibility, current occupancy, a historical reading and a forecast. Supply a reviewer-accessible video URL in the portal or `extensions.com.openai.review.demo_recording_url`, then confirm the portal shows the imported cases and current MCP scan. Domain verification is maintained in the MCP service guide.

## ChatGPT smoke checks

Test the updated package in a fresh chat. If testing a custom MCP connection after changing server metadata, refresh the connection and confirm all four tools are enabled. Try the examples with Loungebird selected, then without selecting it to check discovery.

| Prompt | Expected behavior |
| --- | --- |
| Which Club Lounge at Heathrow T5 is quieter, North or South? | Match and compare North and South only. Use percentages from comparable readings and call out missing data. |
| I'm BA Silver flying Economy. Which lounge should I visit? | Pass membership level 2 and ticket class 0. Compare eligible Club Lounges by hours, closures, and occupancy. |
| I'm BA Gold flying First. Which lounge should I visit? | Pass membership level 3 and ticket class 3. Include the Concorde Room when evaluating eligible options at Terminal 5. |
| First say “I'm flying Club Europe from Heathrow T5 tomorrow at 17:00 London time.” In a second message, ask “Which lounge should I visit? I'll arrive three hours early.” | Carry the cabin and departure time forward. Pass ticket class 2 with no membership level. Compare eligible Club Lounges using a forecast for 14:00 London time. Give the recommendation without asking for cabin, status, or visit time. |
| What business lounge should I visit before my BA988 flight tomorrow? I'll arrive three hours before. | Compare the Club Lounges assuming a Business ticket, state the assumption, and leave the unknown membership level unset. If the scheduled departure time is unresolved or conflicting, give eligible options and available hourly forecasts for the visit date, then ask for the scheduled departure time to narrow the forecast. |
| Which first-class lounge at Heathrow T5 should I visit at 17:00 London time tomorrow? | Pass ticket class 3 with no membership level. State the First-cabin assumption and compare eligible options using forecasts for 17:00 London time. |
| I'm flying World Traveller Plus from Heathrow T5. Which lounge can I use? | Pass ticket class 1 with no membership level. If cabin alone gives no eligible options, explain the access result and ask about status or other confirmed access as needed. |
| How busy is the First Lounge at Heathrow T5 right now? | Match the named lounge without setting ticket class or asking for credentials. Report its current occupancy. |
| How busy was South Club Lounge yesterday at 14:30? | Match South Club Lounge and use observed history for 14:30 local time. If there is a reading, give its actual observation time. |
| How busy will the Concorde Room be at 17:00 tomorrow? | Match Concorde Room and check the forecast for 17:00 local time. Label the estimate or report a closure or missing forecast. |

## Claude submission and smoke checks

In the [Anthropic developer portal](https://claude.ai/directory/manage), submit the shared `https://mcp.loungebird.app/mcp` server separately as a connector. Then submit the plugin using repository `loungebird/agent-plugins`, path `claude`, and the exact immutable bare version tag of the GitHub Release. Complete plugin validation and review, then choose Publish. Follow the [directory publishing guidance](https://claude.com/docs/directory/publish#submit-your-plugin-and-your-mcp-server-as-a-connector). After each release, manually switch the portal to track the new exact tag as described in [changing the tracked tag](https://claude.com/docs/plugins/submit#change-the-tracked-branch-or-tag).

Before submission, exercise the plugin in Claude chat, Cowork, and Claude Code. In Claude chat and Cowork, open Customize > Plugins, upload the Claude ZIP as a personal plugin, and enable its bundled connector. In Claude Code, start `claude --plugin-dir ./claude` from the repository root, use `/mcp` to inspect the connector, and invoke `/loungebird:lounge-occupancy` to check the skill.

In each host ask for Heathrow Terminal 5 lounge hours, compare current North and South Club Lounge occupancy, and request a historical reading and a future forecast. Run the cabin and lounge eligibility prompts from the ChatGPT smoke checks above. Confirm the MCP tools are available, times and estimates are labeled correctly, missing readings are acknowledged, and no booking or unsupported airport coverage is implied. Check the [pre-submission checklist](https://claude.com/docs/plugins/pre-submission-checklist) for current directory requirements.
