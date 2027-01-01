import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Sharedspaces } from 'src/entities/Sharedspaces';
import { SharedspacesController } from './sharedspaces.controller';
import { SharedspacesService } from './sharedspaces.service';
import { SpaceMembers } from 'src/entities/SpaceMembers';
import { Users } from 'src/entities/Users';
import { RolesModule } from 'src/roles/roles.module';
import { SharedspaceFetcher } from './sharedspaces.fetcher';
import { RedisClientModule } from 'src/redisClient/redisClient.module';
import { Roles } from 'src/entities/Roles';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Sharedspaces,
      SpaceMembers,
      Users,
      Roles,
    ]),
    RolesModule,
    RedisClientModule,
  ],
  controllers: [ SharedspacesController ],
  providers: [
    SharedspacesService,
    SharedspaceFetcher,
  ],
  exports: [
    SharedspacesService,
    SharedspaceFetcher,
  ],
})

export class SharedspacesModule {}