---

name: "pr-raise"
description: Raise a PR for existing ADO Item.

----



## Purpose
Automates the submission of a Pull Request using the GitHub CLI (`gh`).

## Prerequisites
- GitHub CLI (`gh`) must be installed and authenticated (`gh auth login`).

## Steps
1. **Lint Check Required**: Before finishing any task, run `npm run lint` (or your project's lint command).
2. **Hard Stop on Failure**: If any lint errors are detected, you MUST stop execution immediately. 
3. **No Silent Fallbacks**: Do not attempt to explain away the error or provide a "partial" solution. Throw a clear error message stating: "Linting failed. Resolve issues before proceeding."
4.  **Identify Changes:** Run `git diff` and `git status` to identify modified files.
5.  **Commit Changes:** Ask the user for a commit message if none is provided, or generate a descriptive one. Run `git add .` and `git commit -m "<message>"`.
6.  **Push Branch:** Push the current branch to the remote repository.
7.  **Create PR:** Use the following command structure:
    `gh pr create --title "<Generated Title>" --body "<Detailed Description>"`
8.  **Summary:** Display the URL of the created PR.

## Rules
- Always use the `gh` CLI.
- Ensure the PR title is concise and informative.
- Ensure the PR body explains *why* the changes were made and lists the files changed.
- If the current branch is not pushed, push it first.

## Example
**User:** Raise a PR for these changes.
**Claude:** `git commit -m "feat: add user authentication"` -> `git push` -> `gh pr create --title "Add user auth" --body "Added auth endpoints."`