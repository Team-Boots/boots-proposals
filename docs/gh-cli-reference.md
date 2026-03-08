# GitHub CLI (`gh`) Quick Reference

## Repos & Cloning

```bash
gh repo clone owner/repo
gh repo create my-repo --public
gh repo view
```

## Pull Requests

```bash
gh pr create --title "title" --body "description"
gh pr list
gh pr view 123
gh pr checkout 123          # switch to a PR's branch
gh pr merge 123
gh pr diff 123
gh pr checks 123            # see CI status
```

## Issues

```bash
gh issue create --title "Bug" --body "details"
gh issue list
gh issue view 45
gh issue close 45
```

## Browsing & Status

```bash
gh browse                   # open repo in browser
gh status                   # your notifications, PRs, issues across repos
gh pr status                # PRs relevant to you in current repo
```

## Code & Search

```bash
gh search repos "query"
gh search code "function_name"
```

## Workflow / CI

```bash
gh run list                 # recent CI runs
gh run view 12345           # details of a run
gh run watch 12345          # live-stream a run
gh run rerun 12345          # retry a failed run
```

## Auth

```bash
gh auth login
gh auth status
```

## `gh api` — The Escape Hatch

Call any GitHub REST or GraphQL endpoint directly, no `curl` or auth headers needed.

### Basics

```bash
# GET is the default
gh api repos/owner/repo

# Specify method
gh api --method POST repos/owner/repo/issues -f title="Bug" -f body="Details"
gh api --method PATCH repos/owner/repo/issues/1 -f state="closed"
gh api --method DELETE repos/owner/repo/issues/1/labels/bug
```

### Useful Flags

```bash
-f key=value          # string field
-F key=value          # typed field (numbers, booleans, null)
-f key=@file.txt      # read value from file
--jq '.field'         # filter JSON output (like piping to jq)
--paginate            # auto-follow pagination
--silent              # suppress output
-i                    # include response headers
```

### Real-World Examples

```bash
# Read PR comments
gh api repos/owner/repo/pulls/123/comments --jq '.[].body'

# List workflow runs for a branch
gh api repos/owner/repo/actions/runs?branch=my-branch --jq '.workflow_runs[].conclusion'

# Add a label to an issue
gh api --method POST repos/owner/repo/issues/45/labels -f 'labels[]=bug'

# Get your rate limit status
gh api rate_limit

# List repo collaborators
gh api repos/owner/repo/collaborators --jq '.[].login'

# Download a release asset
gh api repos/owner/repo/releases/latest --jq '.assets[0].browser_download_url'
```

### GraphQL

```bash
gh api graphql -f query='
  query {
    repository(owner: "owner", name: "repo") {
      pullRequests(last: 5, states: OPEN) {
        nodes { title number author { login } }
      }
    }
  }
'
```

### Why It Matters

Anything you can do on github.com, `gh api` can do from the terminal. The dedicated commands (`gh pr`, `gh issue`, etc.) cover common cases, but when you need something they don't support — reading comments, managing labels, triggering workflows, checking rate limits — `gh api` fills the gap.
