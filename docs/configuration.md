# Configuration

RepoHerd reads `.github/repoherd.yml` from your **default branch**. Every option is optional. A typo is an error, so mistakes never go unnoticed.

```yaml
mode: active # off, shadow (default: only report) or active

claims:
  enabled: true # default true
  max_per_user: 2 # open issues one person can hold, 1 to 50 (default 2)
  blocked_labels: # issues with these labels can't be taken (default none)
    - maintainers-only

checks:
  enabled: true # default true
  skip_maintainers: true # don't check pull requests by maintainers (default true)
  linked_issue:
    enabled: true # default true

pr_size:
  enabled: true # default false

weekly_summary:
  enabled: false # default false
```

- `weekly_summary.enabled` (default: `false`): Enable or disable the weekly maintainer summary issue.
