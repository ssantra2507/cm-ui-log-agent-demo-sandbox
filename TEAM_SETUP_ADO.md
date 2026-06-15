# Team Setup Guide: Azure DevOps Integration with Claude Code

This guide helps team members set up the Azure DevOps (ADO) integration with Claude Code on their local machines.

## 📋 Prerequisites

Before starting, ensure you have:
- ✅ VS Code with Claude Code extension installed
- ✅ Node.js (v16 or higher) installed
- ✅ Git bash or PowerShell
- ✅ Access to symplr Azure DevOps (https://dev.azure.com/symplr)
- ✅ Latest code from the repository

---

## 🚀 One-Time Setup (15 minutes)

### Step 1: Pull Latest Code

```bash
git checkout develop
git pull origin develop
```

After pulling, you should have these files:
- ✅ `.mcp.json` - MCP server configuration
- ✅ `.mcp-servers/azure-devops/` - ADO MCP server code
- ✅ `.git/hooks/commit-msg` - Git hook for AB# validation
- ✅ `.git/hooks/prepare-commit-msg` - Git hook for AB# auto-injection
- ✅ `ADO_WORKFLOW.md` - Workflow documentation

### Step 2: Install MCP Server Dependencies

```bash
cd .mcp-servers/azure-devops
npm install
cd ../..
```

**Expected output:**
```
added 28 packages, and audited 29 packages in 3s
found 0 vulnerabilities
```

### Step 3: Generate Azure DevOps Personal Access Token (PAT)

1. **Navigate to ADO Token Settings:**
   ```
   https://dev.azure.com/symplr/_usersSettings/tokens
   ```

2. **Create New Token:**
   - Click **"+ New Token"**
   - **Name**: `Claude Code MCP Server`
   - **Organization**: `symplr`
   - **Expiration**: 90 days (recommended)
   - **Scopes** - Select these only:
     - ✅ **Work Items**: `Read & Write`
     - ✅ **Code**: `Read`
   - Click **Create**

3. **Copy the Token:**
   - ⚠️ **Important**: Copy it immediately! You won't see it again.
   - Keep it somewhere safe temporarily (you'll use it in Step 4)

**Security Note:** This token allows Claude to read/update work items on your behalf. Never share it or commit it to git.

### Step 4: Configure Environment Variable

**Choose your operating system:**

#### Windows (PowerShell - Recommended)

```powershell
# Open PowerShell as Administrator (Right-click → Run as Administrator)

# Set the environment variable (replace YOUR_TOKEN_HERE with your actual token)
[System.Environment]::SetEnvironmentVariable('ADO_TOKEN', 'YOUR_TOKEN_HERE', 'User')

# Verify it's set
$env:ADO_TOKEN

# If you see your token printed, you're good! Close PowerShell.
```

#### Windows (Git Bash)

```bash
# Open Git Bash

# Set the environment variable for current session
export ADO_TOKEN="YOUR_TOKEN_HERE"

# To make it permanent, add to your ~/.bashrc
echo 'export ADO_TOKEN="YOUR_TOKEN_HERE"' >> ~/.bashrc
source ~/.bashrc

# Verify
echo $ADO_TOKEN
```

#### Mac/Linux

```bash
# Add to your shell profile (~/.bashrc, ~/.zshrc, or ~/.bash_profile)
echo 'export ADO_TOKEN="YOUR_TOKEN_HERE"' >> ~/.bashrc
source ~/.bashrc

# Verify
echo $ADO_TOKEN
```

**⚠️ Security Warning:**
- Never commit `.env` files with tokens to git
- Never put the token in `.mcp.json` or any committed file
- Use environment variables only

### Step 5: Enable MCP Server in Claude Code

1. **Create or update** `.claude/settings.local.json` in the repo root:
   ```json
   {
     "enabledMcpjsonServers": [
       "azure-devops"
     ],
     "enableAllProjectMcpServers": true
   }
   ```

2. **Note**: This file is gitignored (local settings only)

### Step 6: Restart VS Code

**Critical**: Close VS Code completely and reopen it.

```
File → Exit (or Alt+F4 on Windows, Cmd+Q on Mac)
Then reopen VS Code
```

This ensures VS Code picks up the new environment variable.

### Step 7: Make Git Hooks Executable (Mac/Linux only)

```bash
chmod +x .git/hooks/commit-msg
chmod +x .git/hooks/prepare-commit-msg
```

**Windows users**: Git hooks should already be executable.

---

## ✅ Verification Tests

Run these tests to confirm everything works:

### Test 1: Check MCP Server

```bash
cd .mcp-servers/azure-devops
echo '{"method":"tools/list","params":{}}' | node index.js
cd ../..
```

**Expected**: JSON output listing 5 tools:
- `ado_get_bug`
- `ado_search_bugs`
- `ado_update_bug_status`
- `ado_add_bug_comment`
- `ado_get_my_bugs`

**If error**: Check that `ADO_TOKEN` environment variable is set (Step 4)

### Test 2: Claude Integration

Open Claude Code in VS Code and try:

```
Claude, get my active ADO bugs
```

**Expected**: List of bugs assigned to you (or "No active bugs found")

**If error**:
1. Restart VS Code (Step 6)
2. Verify ADO_TOKEN: `echo $env:ADO_TOKEN` (PowerShell) or `echo $ADO_TOKEN` (Bash)
3. Check `.claude/settings.local.json` exists with correct content (Step 5)

### Test 3: Git Hooks

```bash
# Test commit-msg hook (should FAIL - no AB#)
git commit --allow-empty -m "Test without AB#"

# Should show error: "Commit message must contain AB# reference"

# Test with AB# (should SUCCEED)
git commit --allow-empty -m "AB#1234567 Test with AB#"

# Test auto-injection
git checkout -b AB#9999999-test-branch
git commit --allow-empty -m "Testing auto-injection"
git log -1
# Should show: "AB#9999999 Testing auto-injection"

# Clean up
git checkout develop
git branch -D AB#9999999-test-branch
```

**Expected**: All tests behave as described

---

## 📂 What's Committed to Git vs. Local

### ✅ Files Committed to Repo (Everyone Gets These)

```
.mcp-servers/
  azure-devops/
    index.js              ← MCP server code
    package.json          ← Dependencies list
    .env.example          ← Template (reference only)
    README.md             ← Server documentation
.git/hooks/
  commit-msg            ← Validates AB# in commits
  prepare-commit-msg    ← Auto-injects AB# from branch
.mcp.json               ← MCP server configuration
ADO_WORKFLOW.md         ← Complete workflow guide
TEAM_SETUP_ADO.md       ← This file
CLAUDE.md               ← Project guidelines (updated)
.vscode/tasks.json      ← VS Code tasks for ADO
```

### ❌ Files NOT Committed (Local Only)

```
.mcp-servers/azure-devops/node_modules/  ← Created by npm install
.mcp-servers/azure-devops/.env           ← If you create it (not recommended)
.claude/settings.local.json              ← Your local Claude settings
```

### 🔒 Never Commit These

- ❌ `.env` files with tokens
- ❌ `node_modules/` directories
- ❌ Personal Access Tokens in any form
- ❌ Local configuration with credentials

---

## 🎯 Quick Start Workflow

Once setup is complete, here's your daily workflow:

### Get Your Bugs

```
Claude, get my active ADO bugs
```

### Get Bug Details

```
Claude, get ADO bug 1610164
```

### Create Branch and Fix

```bash
git checkout develop
git pull
git checkout -b AB#1610164-short-description
```

```
Claude, analyze bug 1610164 and propose a fix
Claude, implement the fix
```

### Commit (AB# auto-injected!)

```bash
git add .
git commit -m "Fix the issue as described"
# AB# automatically added by git hook!

git log -1
# Shows: "AB#1610164 Fix the issue as described"
```

### Update ADO

```
Claude, update ADO bug 1610164 to Resolved with comment "Fixed and tested in Angular"
```

### Push and Create PR

```bash
git push -u origin AB#1610164-short-description
```

```
Claude, create PR for this bug fix
```

**Complete workflow time**: ~10-15 minutes (vs. 30-45 minutes manually)

---

## 🔧 Troubleshooting

### Problem: Claude doesn't recognize ADO commands

**Symptoms**: "I don't have access to that tool" or similar

**Solutions**:
1. Restart VS Code completely (File → Exit, reopen)
2. Verify environment variable:
   - PowerShell: `$env:ADO_TOKEN`
   - Bash: `echo $ADO_TOKEN`
3. Check `.claude/settings.local.json` exists and contains `"azure-devops"`
4. Run Test 1 to verify MCP server works

### Problem: "ADO_TOKEN environment variable not set"

**Symptoms**: MCP server errors or authentication failures

**Solutions**:
1. Run Step 4 again to set the environment variable
2. Make sure you restarted VS Code after setting it (Step 6)
3. For PowerShell, verify with: `$env:ADO_TOKEN`
4. For Bash, verify with: `echo $ADO_TOKEN`
5. If variable is set but still not working, try setting it as System variable instead of User variable

### Problem: Git hooks not working

**Symptoms**: Commits accepted without AB# validation

**Solutions**:
1. Verify hooks exist: `ls -la .git/hooks/`
2. Make them executable (Mac/Linux): `chmod +x .git/hooks/commit-msg .git/hooks/prepare-commit-msg`
3. Check they don't have file extensions (should be `commit-msg`, not `commit-msg.sh`)
4. Re-pull from develop if hooks are missing

### Problem: npm install fails

**Symptoms**: Errors during Step 2

**Solutions**:
1. Check Node.js version: `node --version` (should be v16+)
2. Update npm: `npm install -g npm@latest`
3. Clear npm cache: `npm cache clean --force`
4. Try again: `cd .mcp-servers/azure-devops && npm install`

### Problem: Bug not found

**Symptoms**: "Bug 1610164 not found" or similar

**Solutions**:
1. Verify bug exists in ADO web interface
2. Check you have read permissions on the bug
3. Confirm the project is "GRC"
4. Use numeric ID only (not "AB#1234567", just "1234567") when asking Claude

### Problem: Token expired

**Symptoms**: 401 Unauthorized errors after 90 days

**Solutions**:
1. Generate a new PAT token (Step 3)
2. Update environment variable with new token (Step 4)
3. Restart VS Code (Step 6)
4. Set a calendar reminder to rotate token every 90 days

---

## 📚 Additional Resources

- **[ADO_WORKFLOW.md](ADO_WORKFLOW.md)** - Complete workflow guide with examples
- **[CLAUDE.md](CLAUDE.md)** - Project guidelines and ADO commands
- **[.mcp-servers/azure-devops/README.md](.mcp-servers/azure-devops/README.md)** - MCP server details
- **[SECURITY_GUIDELINES.md](SECURITY_GUIDELINES.md)** - Security best practices

---

## 💡 Tips for Success

1. **Set Token Expiration Reminder**: Add a calendar event for 85 days from now to rotate your PAT token

2. **Use VS Code Tasks**: Press `Ctrl+Shift+P` → "Tasks: Run Task" → Look for ADO tasks

3. **Bookmark ADO Token Page**: https://dev.azure.com/symplr/_usersSettings/tokens

4. **Keep Workflow Open**: Keep `ADO_WORKFLOW.md` bookmarked for quick reference

5. **Test Regularly**: Run verification tests periodically to catch issues early

---

## 🆘 Getting Help

If you're stuck after following this guide:

1. **Check Troubleshooting Section**: Most issues are covered above
2. **Verify All Steps**: Go through Steps 1-7 again carefully
3. **Check Environment Variable**: This is the most common issue
4. **Restart VS Code**: Seriously, restart it completely
5. **Ask the Team**: Someone else may have solved your issue

---

## 📊 Expected Benefits

### Time Savings Per Bug Fix
- **Before**: 30-45 minutes
- **After**: 10-15 minutes
- **Savings**: 20-30 minutes (50-60% reduction)

### Weekly Impact (10 bugs/week)
- **Time saved**: 3-5 hours per week
- **Reduced context switching**: 20-30 fewer switches between tools
- **Improved accuracy**: 100% commit/ADO linkage

### Quality Improvements
- ✅ No missed AB# references in commits
- ✅ Consistent commit message format
- ✅ Automatic ADO updates
- ✅ AI-assisted bug analysis
- ✅ Faster PR creation

---

## 🔒 Security Best Practices

1. **PAT Token Security**:
   - ✅ Store in environment variable only
   - ✅ Use minimal permissions (Work Items: Read & Write)
   - ✅ Set 90-day expiration
   - ✅ Never commit to git
   - ✅ Rotate regularly

2. **Local Settings**:
   - ✅ `.claude/settings.local.json` is gitignored
   - ✅ `.env` files are gitignored
   - ✅ `node_modules/` is gitignored

3. **Commit Safety**:
   - ✅ Git hooks prevent commits without AB#
   - ✅ Review code before committing
   - ✅ Never commit sensitive information

---

## 📝 Changelog

**Version 1.0 - April 13, 2026**
- Initial team setup guide created
- MCP server moved into repository at `.mcp-servers/azure-devops/`
- Updated `.mcp.json` to use relative paths
- Git hooks included in repository
- Complete documentation suite added

---

## ✅ Setup Checklist

Use this checklist to track your setup progress:

- [ ] Step 1: Pulled latest code from develop
- [ ] Step 2: Installed MCP server dependencies (`npm install`)
- [ ] Step 3: Generated Azure DevOps PAT token
- [ ] Step 4: Set `ADO_TOKEN` environment variable
- [ ] Step 5: Created `.claude/settings.local.json`
- [ ] Step 6: Restarted VS Code completely
- [ ] Step 7: Made git hooks executable (Mac/Linux only)
- [ ] Test 1: MCP server responds to `tools/list`
- [ ] Test 2: Claude can fetch ADO bugs
- [ ] Test 3: Git hooks validate and inject AB#
- [ ] 🎉 Setup complete!

---

*This guide is maintained by the development team. Last updated: April 13, 2026*
