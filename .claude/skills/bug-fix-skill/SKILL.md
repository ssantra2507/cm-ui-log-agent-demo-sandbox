---
name: bug-fix-skill
# prettier-ignore
description: Skill is to fix the bugs which with given ADO number

---

## INPUTS

- Get work Item - $ARGUMENTS

# ADO Coding Assistant

When tasked to write code based on an ADO item, follow these steps:
1.  **Show Work Details**: Get Work Item - $ARGUMENTS
2.  **Analyze Context**: Read the ADO work item details (ID, Title, Description, Repro Steps, Impacted Workflows,Expected Result) provided in the conversation.
3.  **Plan**: Outline the necessary changes:
    *   First give Plan mode implementation.
    *   Functions to implement.
    *   Write unit tests where required.
    *   Ensure the code coverage is done.

4.  **Code Generation**: Write the code using appropriate languages and frameworks mentioned in the ADO item.
5.  **File Operations**: Create the necessary files in the current working directory.
6.  **Review**: Verify the generated code satisfies the ADO Repro Steps and acceptance criteria.
7. **Lint**: Run `npm run lint`.
8. **Fix**: If linting fails, attempt to fix issues using `npm run lint --fix` or manual edits.
9. **Verify**: Re-run `npm run lint` to ensure a clean exit (exit code 0).
10. **Raise PR**: Only after a successful lint run, proceed to commit and use the GitHub CLI (`gh pr create`) to raise the PR.



## OUTPUT FORMAT

### Coverage Analysis

  * FileName which line and where to

**Key Instructions**:
*   If the ADO item mentions a specific branch, switch to it using `git checkout`.
*   Always use `4` spaces for indentation.
*   Document the code appropriately.
---------