import type {
  WrikeAccount,
  WrikeSpace,
  WrikeFolder,
  WrikeTask,
  WrikeContact,
  WrikeComment,
  WrikeWorkflow,
  WrikeCustomField,
  WrikeResponse,
} from '../src/types.js';

// Canned Wrike API responses for unit tests.
// All IDs follow the Wrike alphanumeric format.

export const ACCOUNT: WrikeAccount = {
  id: 'IEABMHYA',
  name: 'Test Workspace',
  dateFormat: 'MM/dd/yyyy',
  firstDayOfWeek: 'Mon',
  rootFolderId: 'IEABMHYI4ROOTFLD',
  recycleBinId: 'IEABMHYI4RECYCLE',
  subscription: { type: 'Business', userLimit: 50 },
};

export const CONTACTS: WrikeContact[] = [
  {
    id: 'KUABMHYA',
    firstName: 'Jane',
    lastName: 'Doe',
    type: 'Person',
    primaryEmail: 'jane@example.com',
    me: true,
  },
  {
    id: 'KUABMHYB',
    firstName: 'Bob',
    lastName: 'Smith',
    type: 'Person',
    primaryEmail: 'bob@example.com',
  },
];

export const SPACES: WrikeSpace[] = [
  {
    id: 'IEABMHYS1',
    title: 'Engineering',
    accessType: 'Public',
    archived: false,
  },
  {
    id: 'IEABMHYS2',
    title: 'Personal',
    accessType: 'Personal',
    archived: false,
  },
];

export const FOLDERS: WrikeFolder[] = [
  {
    id: 'IEABMHYF1',
    title: 'Sprint 42',
    childIds: ['IEABMHYF2'],
    parentIds: [],
    scope: 'WsFolder',
  },
  {
    id: 'IEABMHYF2',
    title: 'Backend',
    childIds: [],
    parentIds: ['IEABMHYF1'],
    scope: 'WsFolder',
    project: {
      ownerIds: ['KUABMHYA'],
      status: 'Green',
      startDate: '2026-02-01',
      endDate: '2026-02-28',
    },
  },
];

export const TASKS: WrikeTask[] = [
  {
    id: 'IEABMHYT1',
    accountId: 'IEABMHYA',
    title: 'Fix login bug',
    status: 'Active',
    importance: 'High',
    createdDate: '2026-02-10T09:00:00Z',
    updatedDate: '2026-02-15T14:30:00Z',
    dates: { type: 'Planned', start: '2026-02-10', due: '2026-02-20' },
    scope: 'WsTask',
    permalink: 'https://www.wrike.com/open.htm?id=100001',
    responsibleIds: ['KUABMHYA'],
    parentIds: ['IEABMHYF2'],
    customStatusId: 'IEABMHYJMAACTIVE',
    customFields: [{ id: 'IEABMHYCF1', value: 'P1' }],
  },
  {
    id: 'IEABMHYT2',
    accountId: 'IEABMHYA',
    title: 'Write tests',
    status: 'Active',
    importance: 'Normal',
    createdDate: '2026-02-12T10:00:00Z',
    updatedDate: '2026-02-14T11:00:00Z',
    dates: { type: 'Backlog' },
    scope: 'WsTask',
    permalink: 'https://www.wrike.com/open.htm?id=100002',
    responsibleIds: ['KUABMHYB'],
    parentIds: ['IEABMHYF2'],
  },
];

export const WORKFLOWS: WrikeWorkflow[] = [
  {
    id: 'IEABMHYW1',
    name: 'Default Workflow',
    standard: true,
    hidden: false,
    customStatuses: [
      {
        id: 'IEABMHYJMAACTIVE',
        name: 'In Progress',
        standardName: false,
        color: 'Blue',
        standard: false,
        group: 'Active',
        hidden: false,
      },
      {
        id: 'IEABMHYJMADONE',
        name: 'Done',
        standardName: false,
        color: 'Green',
        standard: false,
        group: 'Completed',
        hidden: false,
      },
    ],
  },
];

export const CUSTOM_FIELDS: WrikeCustomField[] = [
  {
    id: 'IEABMHYCF1',
    accountId: 'IEABMHYA',
    title: 'Priority Label',
    type: 'Text',
  },
  {
    id: 'IEABMHYCF2',
    accountId: 'IEABMHYA',
    title: 'Story Points',
    type: 'Numeric',
  },
];

export const COMMENTS: WrikeComment[] = [
  {
    id: 'IEABMHYC1',
    authorId: 'KUABMHYA',
    text: 'Investigating now',
    createdDate: '2026-02-15T15:00:00Z',
    taskId: 'IEABMHYT1',
  },
];

// Helper to wrap data in a Wrike response envelope
export function wrikeResponse<T>(kind: string, data: T[]): WrikeResponse<T> {
  return { kind, data };
}
