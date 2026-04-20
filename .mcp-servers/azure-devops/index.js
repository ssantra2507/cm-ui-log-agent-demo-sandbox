#!/usr/bin/env node
/**
 * Azure DevOps MCP Server
 *
 * Provides Model Context Protocol (MCP) tools for querying and updating
 * Azure DevOps work items, specifically designed for bug fix workflows.
 */

import * as azdev from 'azure-devops-node-api';
import * as WorkItemTrackingInterfaces from 'azure-devops-node-api/interfaces/WorkItemTrackingInterfaces.js';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Configuration from environment
const ADO_ORG_URL = process.env.ADO_ORG_URL || 'https://dev.azure.com/symplr';
const ADO_TOKEN = process.env.ADO_TOKEN;
const ADO_PROJECT = process.env.ADO_PROJECT || 'GRC';

// Validate required configuration
if (!ADO_TOKEN) {
  console.error(JSON.stringify({
    error: {
      code: -32603,
      message: 'ADO_TOKEN environment variable not set. Please configure your Personal Access Token.'
    }
  }));
  process.exit(1);
}

// Initialize Azure DevOps API connection
const authHandler = azdev.getPersonalAccessTokenHandler(ADO_TOKEN);
const connection = new azdev.WebApi(ADO_ORG_URL, authHandler);

/**
 * Main MCP request handler
 */
async function handleRequest(request) {
  const { method, params, id } = request;

  try {
    switch (method) {
      case 'initialize':
        return {
          jsonrpc: '2.0',
          id: id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: {
              tools: {}
            },
            serverInfo: {
              name: 'ado-mcp-server',
              version: '1.0.0'
            }
          }
        };

      case 'initialized':
        // Client notification that initialization is complete
        return null;

      case 'shutdown':
        // Graceful shutdown
        return {
          jsonrpc: '2.0',
          id: id,
          result: null
        };

      case 'tools/list':
        return {
          jsonrpc: '2.0',
          id: id,
          result: {
            tools: [
            {
              name: 'ado_get_bug',
              description: 'Get detailed bug information from Azure DevOps by ID. Returns title, description, reproduction steps, state, priority, severity, assignee, and dates.',
              inputSchema: {
                type: 'object',
                properties: {
                  bugId: {
                    type: 'string',
                    description: 'Bug ID (numeric only, e.g., "1481589" not "AB#1481589")'
                  }
                },
                required: ['bugId']
              }
            },
            {
              name: 'ado_search_bugs',
              description: 'Search for bugs in Azure DevOps using filters. Returns a list of matching bugs with basic information.',
              inputSchema: {
                type: 'object',
                properties: {
                  query: {
                    type: 'string',
                    description: 'Search query - searches in title and description'
                  },
                  state: {
                    type: 'string',
                    description: 'Filter by bug state (default: Active)',
                    enum: ['Active', 'Resolved', 'Closed', 'All']
                  },
                  assignedTo: {
                    type: 'string',
                    description: 'Filter by assignee (name or email)'
                  },
                  limit: {
                    type: 'number',
                    description: 'Maximum number of results to return (default: 10, max: 50)'
                  }
                },
                required: []
              }
            },
            {
              name: 'ado_update_bug_status',
              description: 'Update the status of a bug in Azure DevOps. Can optionally add a comment explaining the change.',
              inputSchema: {
                type: 'object',
                properties: {
                  bugId: {
                    type: 'string',
                    description: 'Bug ID to update'
                  },
                  state: {
                    type: 'string',
                    description: 'New state for the bug',
                    enum: ['Active', 'Resolved', 'Closed']
                  },
                  comment: {
                    type: 'string',
                    description: 'Optional comment to add to the work item history'
                  }
                },
                required: ['bugId', 'state']
              }
            },
            {
              name: 'ado_add_bug_comment',
              description: 'Add a comment to a bug in Azure DevOps. Useful for documenting progress, findings, or decisions.',
              inputSchema: {
                type: 'object',
                properties: {
                  bugId: {
                    type: 'string',
                    description: 'Bug ID to comment on'
                  },
                  comment: {
                    type: 'string',
                    description: 'Comment text to add to the bug'
                  }
                },
                required: ['bugId', 'comment']
              }
            },
            {
              name: 'ado_get_my_bugs',
              description: 'Get bugs assigned to the authenticated user. Returns active bugs by default.',
              inputSchema: {
                type: 'object',
                properties: {
                  state: {
                    type: 'string',
                    description: 'Filter by state (default: Active)',
                    enum: ['Active', 'Resolved', 'Closed', 'All']
                  },
                  limit: {
                    type: 'number',
                    description: 'Maximum number of results (default: 20, max: 100)'
                  }
                },
                required: []
              }
            }
          ]
          }
        };

      case 'tools/call':
        const toolResult = await handleToolCall(params);
        return {
          jsonrpc: '2.0',
          id: id,
          result: toolResult
        };

      default:
        throw new Error(`Unknown method: ${method}`);
    }
  } catch (error) {
    return {
      jsonrpc: '2.0',
      id: id,
      error: {
        code: -32603,
        message: error.message,
        data: error.stack
      }
    };
  }
}

/**
 * Handle individual tool invocations
 */
async function handleToolCall(params) {
  const { name, arguments: args } = params;

  const witApi = await connection.getWorkItemTrackingApi();

  try {
    switch (name) {
      case 'ado_get_bug':
        return await getBug(witApi, args.bugId);

      case 'ado_search_bugs':
        return await searchBugs(witApi, args);

      case 'ado_update_bug_status':
        return await updateBugStatus(witApi, args.bugId, args.state, args.comment);

      case 'ado_add_bug_comment':
        return await addBugComment(witApi, args.bugId, args.comment);

      case 'ado_get_my_bugs':
        return await getMyBugs(witApi, args.state || 'Active', args.limit || 20);

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            error: true,
            message: error.message,
            code: error.statusCode || 'UNKNOWN'
          }, null, 2)
        }
      ]
    };
  }
}

/**
 * Get detailed bug information
 */
async function getBug(witApi, bugId) {
  const workItemId = parseInt(bugId);
  if (isNaN(workItemId)) {
    throw new Error(`Invalid bug ID: ${bugId}. Must be numeric.`);
  }

  const workItem = await witApi.getWorkItem(
    workItemId,
    undefined,
    undefined,
    WorkItemTrackingInterfaces.WorkItemExpand.All
  );

  if (!workItem) {
    throw new Error(`Bug ${bugId} not found. Check the bug ID and ensure you have access to it.`);
  }

  const fields = workItem.fields || {};

  const bugDetails = {
    id: workItem.id,
    url: workItem._links?.html?.href || `${ADO_ORG_URL}/${ADO_PROJECT}/_workitems/edit/${bugId}`,

    // Core fields
    title: fields['System.Title'] || 'No title',
    description: stripHtml(fields['System.Description'] || 'No description'),
    reproSteps: stripHtml(fields['Microsoft.VSTS.TCM.ReproSteps'] || 'No reproduction steps provided'),
    acceptanceCriteria: stripHtml(fields['Microsoft.VSTS.Common.AcceptanceCriteria'] || 'No acceptance criteria'),

    // Status and classification
    state: fields['System.State'] || 'Unknown',
    priority: fields['Microsoft.VSTS.Common.Priority'] || 'Not set',
    severity: fields['Microsoft.VSTS.Common.Severity'] || 'Not set',
    tags: fields['System.Tags'] || '',

    // People
    createdBy: fields['System.CreatedBy']?.displayName || 'Unknown',
    assignedTo: fields['System.AssignedTo']?.displayName || 'Unassigned',
    changedBy: fields['System.ChangedBy']?.displayName || 'Unknown',

    // Dates
    createdDate: fields['System.CreatedDate'] || null,
    changedDate: fields['System.ChangedDate'] || null,
    closedDate: fields['Microsoft.VSTS.Common.ClosedDate'] || null,

    // Additional context
    areaPath: fields['System.AreaPath'] || '',
    iterationPath: fields['System.IterationPath'] || '',
    workItemType: fields['System.WorkItemType'] || 'Bug'
  };

  return {
    content: [
      {
        type: 'text',
        text: `# Bug AB#${bugId}: ${bugDetails.title}

**Status:** ${bugDetails.state} | **Priority:** ${bugDetails.priority} | **Severity:** ${bugDetails.severity}
**Assigned To:** ${bugDetails.assignedTo}
**URL:** ${bugDetails.url}

## Description
${bugDetails.description}

## Reproduction Steps
${bugDetails.reproSteps}

## Acceptance Criteria
${bugDetails.acceptanceCriteria}

## Details
- **Created:** ${bugDetails.createdDate} by ${bugDetails.createdBy}
- **Last Changed:** ${bugDetails.changedDate} by ${bugDetails.changedBy}
${bugDetails.closedDate ? `- **Closed:** ${bugDetails.closedDate}` : ''}
- **Area:** ${bugDetails.areaPath}
${bugDetails.tags ? `- **Tags:** ${bugDetails.tags}` : ''}

---
*Use this information to understand the bug context before proposing a fix.*`
      }
    ]
  };
}

/**
 * Search for bugs using WIQL query
 */
async function searchBugs(witApi, args) {
  const { query, state, assignedTo, limit = 10 } = args;
  const maxLimit = Math.min(limit, 50);

  let wiql = `SELECT [System.Id], [System.Title], [System.State], [System.AssignedTo], [Microsoft.VSTS.Common.Priority], [Microsoft.VSTS.Common.Severity]
    FROM WorkItems
    WHERE [System.TeamProject] = '${ADO_PROJECT}'
    AND [System.WorkItemType] = 'Bug'`;

  if (state && state !== 'All') {
    wiql += ` AND [System.State] = '${state}'`;
  }

  if (assignedTo) {
    wiql += ` AND [System.AssignedTo] CONTAINS '${assignedTo}'`;
  }

  if (query) {
    const escapedQuery = query.replace(/'/g, "''");
    wiql += ` AND ([System.Title] CONTAINS '${escapedQuery}' OR [System.Description] CONTAINS '${escapedQuery}')`;
  }

  wiql += ` ORDER BY [Microsoft.VSTS.Common.Priority], [System.ChangedDate] DESC`;

  const result = await witApi.queryByWiql({ query: wiql });
  const workItemIds = (result.workItems || []).slice(0, maxLimit).map(wi => wi.id);

  if (workItemIds.length === 0) {
    return {
      content: [
        {
          type: 'text',
          text: `No bugs found matching your search criteria.\n\n**Search Parameters:**\n${query ? `- Query: "${query}"\n` : ''}${state && state !== 'All' ? `- State: ${state}\n` : ''}${assignedTo ? `- Assigned To: ${assignedTo}\n` : ''}`
        }
      ]
    };
  }

  const workItems = await witApi.getWorkItems(
    workItemIds,
    undefined,
    undefined,
    WorkItemTrackingInterfaces.WorkItemExpand.None
  );

  const bugList = workItems.map(wi => {
    const fields = wi.fields || {};
    return {
      id: wi.id,
      title: fields['System.Title'] || 'No title',
      state: fields['System.State'] || 'Unknown',
      priority: fields['Microsoft.VSTS.Common.Priority'] || 'Not set',
      severity: fields['Microsoft.VSTS.Common.Severity'] || 'Not set',
      assignedTo: fields['System.AssignedTo']?.displayName || 'Unassigned',
      changedDate: fields['System.ChangedDate'] || '',
      url: `${ADO_ORG_URL}/${ADO_PROJECT}/_workitems/edit/${wi.id}`
    };
  });

  const bugTable = bugList.map(bug =>
    `- **AB#${bug.id}** [P${bug.priority}] ${bug.title}\n  State: ${bug.state} | Assigned: ${bug.assignedTo}\n  ${bug.url}`
  ).join('\n\n');

  return {
    content: [
      {
        type: 'text',
        text: `# Found ${bugList.length} Bug${bugList.length !== 1 ? 's' : ''}

${bugTable}

---
*Use "ado_get_bug" with a specific bug ID to see full details.*`
      }
    ]
  };
}

/**
 * Update bug status
 */
async function updateBugStatus(witApi, bugId, state, comment) {
  const workItemId = parseInt(bugId);
  if (isNaN(workItemId)) {
    throw new Error(`Invalid bug ID: ${bugId}`);
  }

  const patchDocument = [
    {
      op: 'add',
      path: '/fields/System.State',
      value: state
    }
  ];

  if (comment) {
    patchDocument.push({
      op: 'add',
      path: '/fields/System.History',
      value: comment
    });
  }

  const result = await witApi.updateWorkItem(
    undefined,
    patchDocument,
    workItemId
  );

  return {
    content: [
      {
        type: 'text',
        text: `✓ Successfully updated AB#${bugId} to **${state}**${comment ? `\n\nComment added: "${comment}"` : ''}\n\nView in ADO: ${result._links?.html?.href}`
      }
    ]
  };
}

/**
 * Add comment to bug
 */
async function addBugComment(witApi, bugId, comment) {
  const workItemId = parseInt(bugId);
  if (isNaN(workItemId)) {
    throw new Error(`Invalid bug ID: ${bugId}`);
  }

  const patchDocument = [
    {
      op: 'add',
      path: '/fields/System.History',
      value: comment
    }
  ];

  await witApi.updateWorkItem(
    undefined,
    patchDocument,
    workItemId
  );

  return {
    content: [
      {
        type: 'text',
        text: `✓ Comment added to AB#${bugId}\n\n"${comment}"`
      }
    ]
  };
}

/**
 * Get bugs assigned to the current user
 */
async function getMyBugs(witApi, state, limit) {
  const maxLimit = Math.min(limit, 100);

  let wiql = `SELECT [System.Id], [System.Title], [System.State], [Microsoft.VSTS.Common.Priority], [Microsoft.VSTS.Common.Severity], [System.ChangedDate]
    FROM WorkItems
    WHERE [System.TeamProject] = '${ADO_PROJECT}'
    AND [System.WorkItemType] = 'Bug'
    AND [System.AssignedTo] = @Me`;

  if (state !== 'All') {
    wiql += ` AND [System.State] = '${state}'`;
  }

  wiql += ` ORDER BY [Microsoft.VSTS.Common.Priority], [System.ChangedDate] DESC`;

  const result = await witApi.queryByWiql({ query: wiql });
  const workItemIds = (result.workItems || []).slice(0, maxLimit).map(wi => wi.id);

  if (workItemIds.length === 0) {
    return {
      content: [
        {
          type: 'text',
          text: `No ${state !== 'All' ? state.toLowerCase() : ''} bugs assigned to you.${state === 'Active' ? ' Great job! 🎉' : ''}`
        }
      ]
    };
  }

  const workItems = await witApi.getWorkItems(workItemIds);

  const bugList = workItems.map(wi => {
    const fields = wi.fields || {};
    return {
      id: wi.id,
      title: fields['System.Title'] || 'No title',
      state: fields['System.State'] || 'Unknown',
      priority: fields['Microsoft.VSTS.Common.Priority'] || 'Not set',
      severity: fields['Microsoft.VSTS.Common.Severity'] || 'Not set',
      changedDate: new Date(fields['System.ChangedDate']).toLocaleDateString(),
      url: `${ADO_ORG_URL}/${ADO_PROJECT}/_workitems/edit/${wi.id}`
    };
  });

  // Group by priority
  const byPriority = bugList.reduce((acc, bug) => {
    const p = `P${bug.priority}`;
    if (!acc[p]) acc[p] = [];
    acc[p].push(bug);
    return acc;
  }, {});

  let output = `# Your ${state !== 'All' ? state : ''} Bugs (${bugList.length})\n\n`;

  ['P1', 'P2', 'P3', 'P4'].forEach(priority => {
    if (byPriority[priority] && byPriority[priority].length > 0) {
      output += `## ${priority} Priority (${byPriority[priority].length})\n\n`;
      byPriority[priority].forEach(bug => {
        output += `- **AB#${bug.id}** ${bug.title}\n`;
        output += `  State: ${bug.state} | Sev: ${bug.severity} | Changed: ${bug.changedDate}\n`;
        output += `  ${bug.url}\n\n`;
      });
    }
  });

  output += '\n---\n*Select a bug to work on and use "ado_get_bug" to see full details.*';

  return {
    content: [
      { type: 'text', text: output }
    ]
  };
}

/**
 * Helper: Strip HTML tags from text
 */
function stripHtml(html) {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .trim();
}

/**
 * Main MCP server loop - reads JSON-RPC requests from stdin
 */
process.stdin.setEncoding('utf8');
let buffer = '';

process.stdin.on('data', async (chunk) => {
  buffer += chunk;

  const lines = buffer.split('\n');
  buffer = lines.pop() || '';

  for (const line of lines) {
    if (line.trim()) {
      try {
        const request = JSON.parse(line);
        const response = await handleRequest(request);
        // Only send response if there is one (notifications like 'initialized' return null)
        if (response !== null) {
          console.log(JSON.stringify(response));
        }
      } catch (error) {
        console.error(JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: {
            code: -32700,
            message: 'Parse error',
            data: error.message
          }
        }));
      }
    }
  }
});

process.on('SIGINT', () => {
  process.exit(0);
});

process.on('SIGTERM', () => {
  process.exit(0);
});
