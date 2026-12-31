# Manifest templates — the depth behind plugin-dev §2–§3

Read this when you create a marketplace or a plugin from scratch, or when a host rejects a manifest.
These are the field sets Claude Code and Codex accept; hosts add fields over time, so when a
host's validator complains about something not shown here, trust the validator and update this file.

## Claude marketplace — `.claude-plugin/marketplace.json`

```json
{
  "name": "<marketplace-name>",
  "owner": { "name": "Your Name", "email": "you@example.com" },
  "metadata": {
    "description": "One line on what this marketplace is.",
    "version": "0.1.0"
  },
  "plugins": [
    {
      "name": "<plugin-name>",
      "source": "./plugins/<plugin-name>",
      "description": "One sentence: what it does + when to install it."
    }
  ]
}
```

## Codex marketplace — `.agents/plugins/marketplace.json`

```json
{
  "name": "<marketplace-name>",
  "interface": { "displayName": "<Marketplace Name>" },
  "plugins": [
    {
      "name": "<plugin-name>",
      "source": { "source": "local", "path": "./plugins/<plugin-name>" },
      "policy": { "installation": "AVAILABLE", "authentication": "ON_INSTALL" },
      "category": "Productivity",
      "description": "One sentence for the Codex Directory."
    }
  ]
}
```

## Plugin — `.claude-plugin/plugin.json`

```json
{ "name": "<plugin-name>", "version": "0.1.0", "description": "…", "author": { "name": "…", "email": "…" } }
```

## Plugin — `.codex-plugin/plugin.json` (a superset)

```json
{
  "name": "<plugin-name>", "version": "0.1.0", "description": "…",
  "author": { "name": "…", "email": "…" }, "license": "MIT",
  "keywords": ["…"], "skills": "./skills/",
  "interface": {
    "displayName": "<Plugin Name>", "shortDescription": "…", "longDescription": "…",
    "developerName": "…", "category": "Productivity",
    "capabilities": ["Read", "Write"],
    "defaultPrompt": ["A prompt that shows off the plugin"]
  }
}
```

## Hooks — `hooks/hooks.json` (one file, both hosts)

A session-start hook, as the pattern for any event:

```json
{
  "hooks": {
    "SessionStart": [
      {
        "matcher": "startup|resume",
        "hooks": [
          {
            "type": "command",
            "command": "\"${CLAUDE_PLUGIN_ROOT}\"/hooks/scripts/<name>.sh",
            "timeout": 5
          }
        ]
      }
    ]
  }
}
```

The script needs its executable bit (`chmod +x`), exits 0, and prints one JSON object or nothing. It
gets the event as JSON on stdin and may ignore it. Check the repo's own rules for its language first.
The field decides who reads the text:

```json
{"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": "for the model"}}
```

```json
{"systemMessage": "for the person"}
```

For `SessionStart` the matcher filters how the session started (`startup`, `resume`, `clear`,
`compact`, `fork`); without one the hook fires on all of them. Other events and fields differ between
the hosts, so check both hosts' hook docs before you use one. The manifest check only proves that the
file parses: a wrong event name or field still passes it, so start a session on each host and look for
the text. Tell installers in the plugin's README that it has a hook and what Codex needs to run it
(plugin-dev §3).

## Skill — `agents/openai.yaml` (Codex, optional)

Beside a skill's `SKILL.md`, only when you need one of these (shape as Codex's own bundled skills
ship it):

```yaml
interface:
  display_name: "<Skill Name>"
  short_description: "<one line>"
  default_prompt: "Use $<skill-name> to …"
```

Add a `policy` block only when the skill must run on explicit `$skill` invocation alone — when
that is right is ruled in plugin-dev §3:

```yaml
policy:
  allow_implicit_invocation: false
```

`interface` drives the Codex Directory card; `capabilities` and `defaultPrompt` are what that card
shows. `policy.installation` / `policy.authentication` take host-defined enum values — `AVAILABLE` /
`ON_INSTALL` are the common defaults; check the host's docs for the others before using them.
