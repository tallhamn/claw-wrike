import { program } from 'commander';
import { resolveConfig, saveConfig, loadConfig } from './config.js';
import { WrikeClient } from './client.js';
import { Cache } from './cache.js';
import { ok, fail } from './output.js';
import type { WrikeAccount } from './types.js';
import { accountInfo } from './commands/account.js';
import { spaceList, spaceGet } from './commands/spaces.js';
import { folderList, folderGet, folderCreate, folderUpdate, folderDelete } from './commands/folders.js';
import {
  taskList,
  taskGet,
  taskCreate,
  taskUpdate,
  taskDelete,
  taskByPermalink,
} from './commands/tasks.js';
import { commentList, commentAdd, commentUpdate, commentDelete } from './commands/comments.js';
import { contactList, contactGet } from './commands/contacts.js';
import { workflowList } from './commands/workflows.js';
import { customFieldList } from './commands/custom-fields.js';

function getClientAndCache(): { client: WrikeClient; cache: Cache } {
  const config = resolveConfig();
  const client = new WrikeClient(config);
  const cache = new Cache(client);
  return { client, cache };
}

// Wrap an async command handler with JSON output and error handling
function wrap(
  fn: (...args: any[]) => Promise<unknown>,
): (...args: any[]) => Promise<void> {
  return async (...args: any[]) => {
    try {
      ok(await fn(...args));
    } catch (err) {
      fail(err instanceof Error ? err.message : String(err));
    }
  };
}

program
  .name('claw-wrike')
  .description('CLI for the Wrike REST API')
  .version('0.1.0');

// ── Config ──────────────────────────────────────────────────────────────────

const configCmd = program.command('config').description('Manage configuration');

configCmd
  .command('set')
  .description('Set API token and auto-detect data center')
  .requiredOption('--token <token>', 'Wrike permanent API token')
  .option('--host <host>', 'API host override (www.wrike.com or app-eu.wrike.com)')
  .action(
    wrap(async (opts) => {
      const hosts = opts.host
        ? [opts.host]
        : ['www.wrike.com', 'app-eu.wrike.com'];
      let lastError: Error | undefined;

      for (const host of hosts) {
        try {
          const client = new WrikeClient({ token: opts.token, host });
          const accounts = await client.get<WrikeAccount>('/account');
          saveConfig({ token: opts.token, host });
          return { host, account: accounts[0] };
        } catch (err) {
          lastError = err instanceof Error ? err : new Error(String(err));
          if (opts.host) throw lastError;
        }
      }

      throw new Error(
        `Token validation failed on all endpoints. ${lastError?.message ?? 'Check your token.'}`,
      );
    }),
  );

configCmd
  .command('show')
  .description('Show current configuration')
  .action(
    wrap(async () => {
      const config = loadConfig();
      if (!config) {
        throw new Error(
          'No configuration found. Run: claw-wrike config set --token <token>',
        );
      }
      return {
        host: config.host,
        tokenPreview: config.token.slice(0, 8) + '...',
      };
    }),
  );

// ── Account ─────────────────────────────────────────────────────────────────

program
  .command('account')
  .description('Show account info')
  .action(
    wrap(async () => {
      const { client } = getClientAndCache();
      return accountInfo(client);
    }),
  );

// ── Spaces ──────────────────────────────────────────────────────────────────

const spaceCmd = program.command('space').description('Manage spaces');

spaceCmd
  .command('list')
  .description('List all spaces')
  .action(
    wrap(async () => {
      const { client } = getClientAndCache();
      return spaceList(client);
    }),
  );

spaceCmd
  .command('get')
  .description('Get a space by ID')
  .requiredOption('--id <id>', 'Space ID')
  .action(
    wrap(async (opts) => {
      const { client } = getClientAndCache();
      return spaceGet(client, opts.id);
    }),
  );

// ── Folders & Projects ──────────────────────────────────────────────────────

const folderCmd = program
  .command('folder')
  .description('Manage folders and projects');

folderCmd
  .command('list')
  .description('List folders')
  .option('--space <id>', 'Filter by space ID')
  .option('--parent <id>', 'Filter by parent folder ID')
  .action(
    wrap(async (opts) => {
      const { client } = getClientAndCache();
      return folderList(client, {
        spaceId: opts.space,
        parentId: opts.parent,
      });
    }),
  );

folderCmd
  .command('get')
  .description('Get a folder or project by ID')
  .requiredOption('--id <id>', 'Folder ID')
  .action(
    wrap(async (opts) => {
      const { client } = getClientAndCache();
      return folderGet(client, opts.id);
    }),
  );

folderCmd
  .command('create')
  .description('Create a folder or project')
  .requiredOption('--parent <id>', 'Parent folder ID')
  .requiredOption('--title <title>', 'Folder/project title')
  .option('--description <text>', 'Folder description')
  .option('--project', 'Create as a project (adds project properties)')
  .option('--owner <id>', 'Project owner contact ID (repeatable)', (val: string, prev: string[]) => [...prev, val], [] as string[])
  .option('--status <id>', 'Project custom status ID')
  .option('--start-date <date>', 'Project start date (YYYY-MM-DD)')
  .option('--end-date <date>', 'Project end date (YYYY-MM-DD)')
  .option('--dry-run', 'Show what would be sent without executing')
  .action(
    wrap(async (opts) => {
      const { client } = getClientAndCache();
      return folderCreate(client, {
        parentId: opts.parent,
        title: opts.title,
        description: opts.description,
        project: opts.project,
        ownerIds: opts.owner?.length ? opts.owner : undefined,
        customStatusId: opts.status,
        startDate: opts.startDate,
        endDate: opts.endDate,
        dryRun: opts.dryRun,
      });
    }),
  );

folderCmd
  .command('update')
  .description('Update a folder or project')
  .requiredOption('--id <id>', 'Folder ID')
  .option('--title <title>', 'New title')
  .option('--description <text>', 'New description')
  .option('--add-parent <id>', 'Add to parent folder')
  .option('--remove-parent <id>', 'Remove from parent folder')
  .option('--dry-run', 'Show what would be sent without executing')
  .action(
    wrap(async (opts) => {
      const { client } = getClientAndCache();
      return folderUpdate(client, opts.id, {
        title: opts.title,
        description: opts.description,
        addParents: opts.addParent ? [opts.addParent] : undefined,
        removeParents: opts.removeParent ? [opts.removeParent] : undefined,
        dryRun: opts.dryRun,
      });
    }),
  );

folderCmd
  .command('delete')
  .description('Delete a folder or project (moves to recycle bin)')
  .requiredOption('--id <id>', 'Folder ID')
  .option('--dry-run', 'Show what would be sent without executing')
  .action(
    wrap(async (opts) => {
      const { client } = getClientAndCache();
      return folderDelete(client, opts.id, { dryRun: opts.dryRun });
    }),
  );

// ── Tasks ───────────────────────────────────────────────────────────────────

const taskCmd = program.command('task').description('Manage tasks');

taskCmd
  .command('list')
  .description('List tasks')
  .option('--folder <id>', 'Filter by folder/project ID')
  .option('--space <id>', 'Filter by space ID')
  .option('--status <status>', 'Filter: Active, Completed, Deferred, Cancelled')
  .option('--assignee <name>', 'Filter by assignee name or ID')
  .option('--importance <level>', 'Filter: High, Normal, Low')
  .option('--limit <n>', 'Max results (default 100)', parseInt)
  .action(
    wrap(async (opts) => {
      const { client, cache } = getClientAndCache();
      return taskList(client, cache, {
        folderId: opts.folder,
        spaceId: opts.space,
        status: opts.status,
        assignee: opts.assignee,
        importance: opts.importance,
        limit: opts.limit,
      });
    }),
  );

taskCmd
  .command('get')
  .description('Get a task by ID (includes full details)')
  .requiredOption('--id <id>', 'Task ID')
  .action(
    wrap(async (opts) => {
      const { client, cache } = getClientAndCache();
      return taskGet(client, cache, opts.id);
    }),
  );

taskCmd
  .command('create')
  .description('Create a task')
  .requiredOption('--folder <id>', 'Parent folder/project ID')
  .requiredOption('--title <title>', 'Task title')
  .option('--description <text>', 'Task description')
  .option('--assignee <name>', 'Assignee name or ID')
  .option('--status <id>', 'Custom status ID')
  .option('--importance <level>', 'High, Normal, or Low')
  .option('--due <date>', 'Due date (YYYY-MM-DD)')
  .option('--start <date>', 'Start date (YYYY-MM-DD)')
  .option('--dry-run', 'Show what would be sent without executing')
  .action(
    wrap(async (opts) => {
      const { client, cache } = getClientAndCache();
      return taskCreate(client, cache, {
        folderId: opts.folder,
        title: opts.title,
        description: opts.description,
        assignee: opts.assignee,
        status: opts.status,
        importance: opts.importance,
        due: opts.due,
        start: opts.start,
        dryRun: opts.dryRun,
      });
    }),
  );

taskCmd
  .command('update')
  .description('Update a task')
  .requiredOption('--id <id>', 'Task ID')
  .option('--title <title>', 'New title')
  .option('--description <text>', 'New description')
  .option('--add-assignee <name>', 'Add assignee by name or ID')
  .option('--remove-assignee <name>', 'Remove assignee by name or ID')
  .option('--status <id>', 'Custom status ID')
  .option('--importance <level>', 'High, Normal, or Low')
  .option('--due <date>', 'Due date (YYYY-MM-DD)')
  .option('--start <date>', 'Start date (YYYY-MM-DD)')
  .option('--dry-run', 'Show what would be sent without executing')
  .action(
    wrap(async (opts) => {
      const { client, cache } = getClientAndCache();
      return taskUpdate(client, cache, opts.id, {
        title: opts.title,
        description: opts.description,
        addAssignee: opts.addAssignee,
        removeAssignee: opts.removeAssignee,
        status: opts.status,
        importance: opts.importance,
        due: opts.due,
        start: opts.start,
        dryRun: opts.dryRun,
      });
    }),
  );

taskCmd
  .command('delete')
  .description('Delete a task (moves to recycle bin)')
  .requiredOption('--id <id>', 'Task ID')
  .option('--dry-run', 'Show what would be sent without executing')
  .action(
    wrap(async (opts) => {
      const { client } = getClientAndCache();
      return taskDelete(client, opts.id, { dryRun: opts.dryRun });
    }),
  );

// ── Comments ────────────────────────────────────────────────────────────────

const commentCmd = program.command('comment').description('Manage comments');

commentCmd
  .command('list')
  .description('List comments on a task')
  .requiredOption('--task <id>', 'Task ID')
  .action(
    wrap(async (opts) => {
      const { client, cache } = getClientAndCache();
      return commentList(client, cache, opts.task);
    }),
  );

commentCmd
  .command('add')
  .description('Add a comment to a task')
  .requiredOption('--task <id>', 'Task ID')
  .requiredOption('--text <text>', 'Comment text')
  .option('--dry-run', 'Show what would be sent without executing')
  .action(
    wrap(async (opts) => {
      const { client } = getClientAndCache();
      return commentAdd(client, opts.task, opts.text, opts.dryRun);
    }),
  );

commentCmd
  .command('update')
  .description('Update a comment')
  .requiredOption('--id <id>', 'Comment ID')
  .requiredOption('--text <text>', 'New comment text')
  .option('--dry-run', 'Show what would be sent without executing')
  .action(
    wrap(async (opts) => {
      const { client } = getClientAndCache();
      return commentUpdate(client, opts.id, opts.text, opts.dryRun);
    }),
  );

commentCmd
  .command('delete')
  .description('Delete a comment')
  .requiredOption('--id <id>', 'Comment ID')
  .option('--dry-run', 'Show what would be sent without executing')
  .action(
    wrap(async (opts) => {
      const { client } = getClientAndCache();
      return commentDelete(client, opts.id, opts.dryRun);
    }),
  );

// ── Contacts ────────────────────────────────────────────────────────────────

const contactCmd = program.command('contact').description('List contacts');

contactCmd
  .command('list')
  .description('List all contacts')
  .action(
    wrap(async () => {
      const { client } = getClientAndCache();
      return contactList(client);
    }),
  );

contactCmd
  .command('get')
  .description('Get a contact by ID')
  .requiredOption('--id <id>', 'Contact ID')
  .action(
    wrap(async (opts) => {
      const { client } = getClientAndCache();
      return contactGet(client, opts.id);
    }),
  );

// ── Workflows ───────────────────────────────────────────────────────────────

const workflowCmd = program
  .command('workflow')
  .description('Manage workflows');

workflowCmd
  .command('list')
  .description('List all workflows and custom statuses')
  .action(
    wrap(async () => {
      const { client } = getClientAndCache();
      return workflowList(client);
    }),
  );

// ── Custom Fields ───────────────────────────────────────────────────────────

const customFieldCmd = program
  .command('customfield')
  .description('Manage custom fields');

customFieldCmd
  .command('list')
  .description('List all custom fields')
  .action(
    wrap(async () => {
      const { client } = getClientAndCache();
      return customFieldList(client);
    }),
  );

// ── Cache ───────────────────────────────────────────────────────────────────

const cacheCmd = program.command('cache').description('Manage local cache');

cacheCmd
  .command('refresh')
  .description('Force refresh cached contacts, workflows, and custom fields')
  .action(
    wrap(async () => {
      const { client, cache } = getClientAndCache();
      await cache.refresh();
      return { refreshed: ['contacts', 'workflows', 'customFields'] };
    }),
  );

// ── Lookup ──────────────────────────────────────────────────────────────────

program
  .command('lookup')
  .description('Look up a task by its Wrike permalink URL')
  .requiredOption('--permalink <url>', 'Wrike permalink URL')
  .action(
    wrap(async (opts) => {
      const { client, cache } = getClientAndCache();
      return taskByPermalink(client, cache, opts.permalink);
    }),
  );

// ─────────────────────────────────────────────────────────────────────────────

program.parse();
