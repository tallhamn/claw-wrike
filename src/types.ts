// Wrike API v4 response envelope
export interface WrikeResponse<T> {
  kind: string;
  data: T[];
  responseSize?: number;
  nextPageToken?: string;
}

// Account
export interface WrikeAccount {
  id: string;
  name: string;
  dateFormat: string;
  firstDayOfWeek: string;
  rootFolderId: string;
  recycleBinId: string;
  subscription?: {
    type: string;
    userLimit: number;
  };
}

// Space
export interface WrikeSpace {
  id: string;
  title: string;
  avatarUrl?: string;
  accessType: string;
  archived: boolean;
}

// Folder / Project (same entity in Wrike API)
export interface WrikeFolder {
  id: string;
  title: string;
  color?: string;
  childIds?: string[];
  parentIds?: string[];
  scope?: string;
  space?: boolean;
  description?: string;
  project?: WrikeProject;
  customFields?: WrikeCustomFieldValue[];
}

export interface WrikeProject {
  authorId?: string;
  ownerIds?: string[];
  status?: string;
  customStatusId?: string;
  startDate?: string;
  endDate?: string;
  createdDate?: string;
  completedDate?: string;
}

// Task
export interface WrikeTask {
  id: string;
  accountId: string;
  title: string;
  status: string;
  importance: string;
  createdDate: string;
  updatedDate: string;
  completedDate?: string;
  dates: WrikeTaskDates;
  scope: string;
  permalink: string;
  priority?: string;
  // Optional fields (must be requested via fields param)
  description?: string;
  briefDescription?: string;
  parentIds?: string[];
  superParentIds?: string[];
  responsibleIds?: string[];
  authorIds?: string[];
  customStatusId?: string;
  customFields?: WrikeCustomFieldValue[];
  hasAttachments?: boolean;
  attachmentCount?: number;
  superTaskIds?: string[];
  subTaskIds?: string[];
  dependencyIds?: string[];
  metadata?: WrikeMetadata[];
  sharedIds?: string[];
}

export interface WrikeTaskDates {
  type: string;
  duration?: number;
  start?: string;
  due?: string;
}

// Enriched task returned by CLI (raw task + resolved names)
export interface EnrichedTask extends WrikeTask {
  assigneeNames?: string[];
  customStatusName?: string;
  customFieldsResolved?: Array<{ id: string; name: string; value: unknown }>;
}

// Contact
export interface WrikeContact {
  id: string;
  firstName: string;
  lastName: string;
  type: string;
  profiles?: WrikeContactProfile[];
  avatarUrl?: string;
  timezone?: string;
  locale?: string;
  deleted?: boolean;
  me?: boolean;
  title?: string;
  companyName?: string;
  phone?: string;
  primaryEmail?: string;
}

export interface WrikeContactProfile {
  accountId: string;
  email?: string;
  role?: string;
  external?: boolean;
  admin?: boolean;
  owner?: boolean;
}

// Comment
export interface WrikeComment {
  id: string;
  authorId: string;
  text: string;
  createdDate: string;
  updatedDate?: string;
  taskId?: string;
  folderId?: string;
}

export interface EnrichedComment extends WrikeComment {
  authorName?: string;
}

// Workflow
export interface WrikeWorkflow {
  id: string;
  name: string;
  standard: boolean;
  hidden: boolean;
  customStatuses: WrikeCustomStatus[];
  space?: { id: string };
}

export interface WrikeCustomStatus {
  id: string;
  name: string;
  standardName: boolean;
  color: string;
  standard: boolean;
  group: string;
  hidden: boolean;
}

// Custom Field
export interface WrikeCustomField {
  id: string;
  accountId: string;
  title: string;
  type: string;
  settings?: Record<string, unknown>;
  sharedIds?: string[];
  spaceId?: string;
}

export interface WrikeCustomFieldValue {
  id: string;
  value?: string | number | boolean;
}

// Metadata
export interface WrikeMetadata {
  key: string;
  value: string;
}
