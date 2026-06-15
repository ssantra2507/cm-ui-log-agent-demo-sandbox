# Azure DevOps Bug Fix Workflow with Claude Code

This guide describes the integrated workflow for fixing bugs using Azure DevOps (ADO), VS Code, Git, and Claude Code.

## Prerequisites

- ✅ VS Code with Azure Boards extension installed
- ✅ Claude Code CLI configured with ADO MCP server
- ✅ Git hooks installed (commit-msg, prepare-commit-msg)
- ✅ Azure DevOps Personal Access Token configured in `ADO_TOKEN` environment variable

## Quick Start: Fix a Bug in 8 Steps

### 1. Find Bugs to Work On

**Ask Claude to list your active bugs:**
```
Claude, get my active ADO bugs
```

Claude will fetch and display:
- All bugs assigned to you
- Grouped by priority (P1, P2, P3, P4)
- With links to view in ADO

**Alternative methods:**
- Use VS Code Azure Boards extension (Activity Bar icon)
- Browse ADO board in web browser

### 2. Get Bug Details with Claude

Once you've identified a bug to work on:

```
Claude, get ADO bug 1481589
```

Claude will fetch:
- Title and description
- Reproduction steps
- Acceptance criteria
- Priority and severity
- Current state
- Assignee information
- Creation and change dates

**This eliminates the need to switch to browser!**

### 3. Create Bug Fix Branch

**Option A: Ask Claude**
```
Claude, create a branch for bug 1481589
```

**Option B: Use VS Code Task**
- Press `Ctrl+Shift+P`
- Type "Tasks: Run Task"
- Select "Bug Fix: Create Branch"
- Enter bug ID when prompted

**Option C: Manual Git Command**
```bash
git checkout develop
git pull
git checkout -b AB#1481589-fix-authentication-bug
```

**Branch Naming Convention:**
- Format: `AB#<bug-id>-<short-description>`
- Example: `AB#1481589-fix-authentication-bug`
- Also accepted: `bug-1481589-fix-authentication-bug`

### 4. Analyze and Fix with Claude

**Ask Claude to analyze the bug:**
```
Claude, analyze this bug and propose a fix
```

Claude will:
- Read the bug details from ADO
- Explore relevant code files in the codebase
- Identify the root cause
- Propose a solution approach
- Show you the changes needed

**Then ask Claude to implement:**
```
Claude, implement the fix
```

Claude will:
- Make the necessary code changes
- Update related files
- Follow Angular coding standards

### 5. Run Tests

Always test your changes:

```bash
npm test
```

Or use VS Code task:
- Run task: "Bug Fix: Run Tests"

For specific test suites:
```bash
npm run unit-test          # Run once without watch
npm run increase-heapmemory # Run with more memory
```

### 6. Commit Changes

The magic happens here - git hooks work automatically!

**Simple commit (AB# auto-injected from branch name):**
```bash
git add .
git commit -m "Fix authentication token validation logic"
```

The `prepare-commit-msg` hook automatically injects `AB#1481589` at the start!

**Manual commit with explicit AB# reference:**
```bash
git add .
git commit -m "AB#1481589 Fix authentication token validation logic

- Fixed token expiration check
- Added error handling for expired tokens
- Updated unit tests for token validation

Fixes AB#1481589"
```

**The `commit-msg` hook validates that your commit has an AB# reference.**

### 7. Update ADO Status with Claude

```
Claude, update ADO bug 1481589 to Resolved with comment "Fixed token validation, PR pending review"
```

Claude will:
- Change bug state to "Resolved"
- Add your comment to the work item history
- Provide confirmation with ADO link

**Status transitions:**
- Active → Resolved (bug fixed, ready for verification)
- Resolved → Closed (verified and deployed)

### 8. Push and Create PR

```bash
git push -u origin AB#1481589-fix-authentication-bug
```

**Then ask Claude to create PR:**
```
Claude, create a PR for this bug fix
```

Claude will:
- Create PR with proper title
- Include bug reference in PR description
- Link to ADO work item
- Add PR template checklist

---

## Common Claude Commands

### Get Bug Information

| Command | Description |
|---------|-------------|
| `get my active ADO bugs` | List bugs assigned to you (Active state) |
| `get my ADO bugs in All state` | List all your bugs regardless of state |
| `get ADO bug 1234567` | Get detailed information for specific bug |
| `search ADO for bugs with "authentication"` | Search bugs by keyword |
| `search ADO for bugs in Resolved state` | Search by state |

### Update Bug Status

| Command | Description |
|---------|-------------|
| `update ADO bug 1234567 to Resolved` | Mark bug as resolved |
| `update ADO bug 1234567 to Closed` | Close the bug |
| `update ADO bug 1234567 to Active` | Reopen a bug |

### Add Comments

| Command | Description |
|---------|-------------|
| `add comment to ADO bug 1234567: "Investigation in progress"` | Add a comment |
| `update ADO bug 1234567 to Resolved with comment "Fixed and tested"` | Update status + comment |

### Branch and PR Operations

| Command | Description |
|---------|-------------|
| `create branch for bug 1234567` | Create properly named branch |
| `create PR for this bug fix` | Create pull request |

---

## Git Hooks Behavior

This repo has two git hooks that automate ADO integration:

### commit-msg Hook

**What it does:**
- Validates that every commit message contains `AB#` followed by digits
- Blocks commits without ADO work item references
- Allows merge commits to skip validation

**Error message if validation fails:**
```
❌ ERROR: Commit message must reference an Azure DevOps work item
Expected format: AB#1234567 Your commit message
```

**How to fix:**
- Add `AB#<bug-id>` to your commit message
- Or let the branch name do it for you (see prepare-commit-msg hook)

### prepare-commit-msg Hook

**What it does:**
- Automatically extracts `AB#` from your branch name
- Injects it at the start of your commit message
- Only runs if commit message doesn't already have `AB#`

**Supported branch formats:**
- `AB#1481589-fix-auth-bug` → injects `AB#1481589`
- `bug-1481589-fix-auth-bug` → injects `AB#1481589`

**Example:**
```bash
git checkout -b AB#1481589-test-branch
git commit -m "Fix authentication"
# Actual commit message becomes: "AB#1481589 Fix authentication"
```

---

## Branch Naming Conventions

**Recommended formats:**

```bash
AB#1481589-short-description
bug-1481589-short-description
```

**Good examples:**
```bash
AB#1588362-color-code-validation
AB#1481589-fix-authentication-bug
bug-1572160-fav-list-documentlist
```

**Avoid:**
```bash
feature/fix-bug              # Missing AB# reference
1481589-fix-bug              # Missing AB# prefix
AB-1481589-fix-bug           # Hyphen instead of #
```

---

## Complete Workflow Example

Here's a real-world example from start to finish:

```bash
# 1. Find bugs
Claude, get my active ADO bugs

# 2. Get details for bug #1588362
Claude, get ADO bug 1588362

# 3. Create branch
git checkout develop
git pull
git checkout -b AB#1588362-color-code-validation-msg

# 4. Analyze
Claude, analyze bug 1588362 and propose a fix

# 5. Implement
Claude, implement the fix

# 6. Test
npm test

# 7. Commit (AB# auto-injected!)
git add .
git commit -m "Fix color code validation message display

- Modified error message display logic in edit-title-modal
- Added markAsTouched() call for immediate validation feedback
- Updated form control validation"

# 8. Update ADO
Claude, update ADO bug 1588362 to Resolved with comment "Fixed validation message display, tests passing"

# 9. Push
git push -u origin AB#1588362-color-code-validation-msg

# 10. Create PR
Claude, create a PR for this bug fix
```

**Total time: 10-15 minutes vs. 30-45 minutes manually!**

---

## Troubleshooting

### "Commit message must reference an Azure DevOps work item"

**Problem:** The commit-msg hook rejected your commit.

**Solutions:**
1. **Add AB# to your commit message:**
   ```bash
   git commit -m "AB#1234567 Your message"
   ```

2. **Use a branch name with AB# so it auto-injects:**
   ```bash
   git checkout -b AB#1234567-fix-issue
   git commit -m "Your message"  # AB# automatically added
   ```

3. **Temporarily bypass the hook** (not recommended):
   ```bash
   git commit --no-verify -m "Your message"
   ```

### Claude can't fetch bug details

**Problem:** "ADO_TOKEN environment variable not set" or authentication errors.

**Solutions:**
1. **Check environment variable:**
   ```powershell
   # PowerShell
   $env:ADO_TOKEN
   ```

2. **Set environment variable:**
   ```powershell
   [System.Environment]::SetEnvironmentVariable('ADO_TOKEN', 'your_token_here', 'User')
   ```

3. **Restart VS Code** after setting the variable

4. **Generate new PAT token:**
   - Visit: https://dev.azure.com/symplr/_usersSettings/tokens
   - Create token with "Work Items: Read & Write" permission

### Git hook not running

**Problem:** Commits go through without validation.

**Solutions:**
1. **Check hook is executable:**
   ```bash
   ls -la .git/hooks/commit-msg
   # Should show: -rwxr-xr-x (executable)
   ```

2. **Make executable:**
   ```bash
   chmod +x .git/hooks/commit-msg
   chmod +x .git/hooks/prepare-commit-msg
   ```

3. **Verify no file extension:**
   ```bash
   # Should be: commit-msg
   # NOT: commit-msg.sh or commit-msg.txt
   ```

### ADO status not updating

**Problem:** Claude says it updated, but ADO still shows old status.

**Solutions:**
1. **Verify PAT permissions:** Token needs "Work Items: Write"
2. **Check bug ID is correct:** Use numeric only (no AB# prefix)
3. **Verify you have edit permission** on the work item in ADO
4. **Refresh ADO page** in browser (Ctrl+F5)

### Bug not found errors

**Problem:** "Bug 1234567 not found"

**Solutions:**
1. **Verify bug exists** in ADO web interface
2. **Check project name** is correct (should be "GRC")
3. **Ensure you have read permission** on the bug
4. **Use numeric ID only** when talking to Claude (not "AB#1234567", just "1234567")

---

## Best Practices

1. **Always fetch bug details** before starting work
   - Use Claude to get context without opening browser
   - Understand repro steps and acceptance criteria first

2. **Use descriptive branch names** with AB# prefix
   - Helps team identify what you're working on
   - Enables automatic AB# injection in commits

3. **Let git hooks do the work**
   - Branch with AB# → commit messages auto-tagged
   - No need to manually type AB# every time

4. **Run tests before committing**
   - `npm test` should always pass
   - Saves time in code review

5. **Update ADO status as you progress**
   - Active: Currently working
   - Resolved: Fixed and tested, PR created
   - Closed: Verified and merged

6. **Add meaningful comments to ADO**
   - Document findings during investigation
   - Explain complex fixes
   - Note any follow-up work needed

7. **Link PRs to ADO work items**
   - Use Claude to create PRs with proper references
   - Ensures traceability

8. **Close bugs only after merge and deploy**
   - Resolved = ready for verification
   - Closed = verified in production

---

## Security Notes

⚠️ **Important security practices:**

1. **PAT Token Storage**
   - Store in user environment variable (not in code)
   - Never commit `.env` files with tokens
   - Never share your token

2. **Token Permissions**
   - Use minimal required permissions (Work Items: Read & Write)
   - Avoid "Full Access" tokens

3. **Token Rotation**
   - Set 90-day expiration
   - Set calendar reminder to rotate
   - Revoke old tokens after creating new ones

4. **Git Hooks Security**
   - Review hook code before making executable
   - Hooks run with your permissions
   - Don't add hooks from untrusted sources

---

## Time Savings

**Before ADO Integration:**
- Switch to ADO web interface → 1 minute
- Find and read bug → 2-3 minutes
- Copy details to notepad → 1 minute
- Create branch manually → 1 minute
- Search codebase → 5-10 minutes
- Fix bug → 10-15 minutes
- Format commit message → 1 minute
- Update ADO status → 2 minutes
- Create PR and link to ADO → 3 minutes

**Total: 30-45 minutes per bug**

**After ADO Integration:**
- Claude fetches bug list → 10 seconds
- Claude gets bug details → 5 seconds
- Claude creates branch → 5 seconds
- Claude analyzes and proposes fix → 1-2 minutes
- Implement fix → 5-10 minutes
- Commit (auto AB# injection) → 10 seconds
- Claude updates ADO status → 5 seconds
- Claude creates PR → 10 seconds

**Total: 10-15 minutes per bug**

**Savings: 20-30 minutes per bug**
**Weekly savings (10 bugs): 3-5 hours**
**Monthly savings (40 bugs): 13-20 hours**

---

## Need Help?

- **ADO Integration Issues:** Check [Troubleshooting](#troubleshooting) section
- **Git Problems:** See [CONTRIBUTING.md](CONTRIBUTING.md)
- **Claude Commands:** See [CLAUDE.md](CLAUDE.md#azure-devops-integration)
- **Security Questions:** See [SECURITY_GUIDELINES.md](SECURITY_GUIDELINES.md)

---

*Last updated: April 2026*
