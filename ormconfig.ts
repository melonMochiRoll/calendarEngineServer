import 'dotenv/config';
import { DataSource, DataSourceOptions } from 'typeorm';
import { Users } from './src/entities/Users';
import { Todos } from './src/entities/Todos';
import { Sharedspaces } from './src/entities/Sharedspaces';
import { Roles } from './src/entities/Roles';
import { JoinRequests } from './src/entities/JoinRequests';
import { SpaceMembers } from './src/entities/SpaceMembers';
import { Chats } from './src/entities/Chats';
import { Images } from './src/entities/Images';
import { RefreshTokens } from 'src/entities/RefreshTokens';
import { Invites } from 'src/entities/Invites';
import path from 'path';
import { BatchScheduler } from 'src/entities/BatchScheduler';
import { ChatRooms } from 'src/entities/ChatRooms';
import { ChatImages } from 'src/entities/ChatImages';
import { ProfileImages } from 'src/entities/ProfileImages';
import { Friendships } from 'src/entities/Friendships';
import { RoomParticipants } from 'src/entities/RoomParticipants';
import { SharedspaceChatRooms } from 'src/entities/SharedspaceChatRooms';
import { DmChatRooms } from 'src/entities/DmChatRooms';
import { RolePermissions } from 'src/entities/RolePermissions';

const dbconfig: DataSourceOptions = {
  type: "mysql",
  host: process.env.DB_ORIGIN,
  port: +process.env.DB_PORT,
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  synchronize: false,
  charset: 'utf8mb4',
  logging: false,
  timezone: '+00:00',
  extra: {
    connectionLimit: 5,
    waitForConnections: true,
    idleTimeout: 60000,
  },
};

export const ormconfig = {
  ...dbconfig,
  entities: [
    Users,
    Todos,
    Sharedspaces,
    ChatRooms,
    SharedspaceChatRooms,
    DmChatRooms,
    Roles,
    JoinRequests,
    SpaceMembers,
    Chats,
    Images,
    ChatImages,
    ProfileImages,
    RefreshTokens,
    Invites,
    BatchScheduler,
    Friendships,
    RoomParticipants,
    RolePermissions,
  ],
};

export default new DataSource({
  ...ormconfig,
  migrations: [path.join(__dirname, '../migrations/*.ts')],
  migrationsTableName: 'migrations',
});