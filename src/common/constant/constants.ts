
export const REFRESH_TOKEN_JTI_LENGTH = 20;

export const REDIS_CHATROOM_LIST_MAX = 100;

export const USER_PROVIDER = {
  LOCAL: 'local',
  NAVER: 'naver',
  GOOGLE: 'google',
} as const;

export const CHATROOM_TYPE = {
  DM: 'dm',
  SPACE: 'space',
};

export const SHAREDSPACE_ROLE = {
  OWNER: 'owner',
  MEMBER: 'member',
  VIEWER: 'viewer',
} as const;

export const SUBSCRIBEDSPACES_SORT = {
  ALL: 'all',
  OWNED: 'owned',
  UNOWNED: 'unowned',
} as const;

export const IMAGE_STATUS = {
  PENDING: 'pending',
  ACTIVE: 'active',
  DELETED: 'deleted',
} as const;

export const IMAGE_TYPE = {
  CHAT: 'chat',
  PROFILE: 'profile',
} as const;

export const INVITE_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  CANCELED: 'canceled',
} as const;

export const JOINREQUEST_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
} as const;

export const FRIENDSHIPS_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
} as const;

export const USER_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
} as const;

export const JOB_NAMES = {
  USER_DELETE: 'user_delete',
  SHAREDSPACE_DELETE: 'sharedspace_delete',
} as const;

export const JOB_STATUS = {
  PENDING: 'pending',
  PROCEEDING: 'proceeding',
  SUCCESS: 'success',
  FAILED: 'failed',
} as const;

export const ChatToServer = {
  JOIN_ROOM: 'join_room',
  LEAVE_ROOM: 'leave_room',
  SEND_CHAT: 'send_chat',
  UPDATE_CHAT: 'update_chat',
  DELETE_CHAT: 'delete_chat',
  DELETE_CHAT_IMAGE: 'delete_chat_image',
} as const;

export const ChatToClient = {
  CHAT_CREATED: 'chat_created',
  CHAT_UPDATED: 'chat_updated',
  CHAT_DELETED: 'chat_deleted',
  CHAT_IMAGE_DELETED: 'chat_image_deleted',
  CHAT_ERROR: 'chat_error',
  READY: 'ready',
} as const;

export const CACHE_EMPTY_SYMBOL = '$$EMPTY$$';

export const ROLE_PERMISSIONS = {
  FULL_ACCESS: 'FULL_ACCESS',
  MANAGE_SPACE: 'manage_space',
  MANAGE_MEMBERS: 'manage_members',
  MANAGE_TODOS: 'manage_todos',
};