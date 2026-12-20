import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, FindOptionsWhere, In, IsNull, LessThan, Repository } from "typeorm";
import { Sharedspaces } from "src/entities/Sharedspaces";
import { TransferSharedspaceOwnerDTO } from "./dto/transfer.sharedspace.owner.dto";
import { SpaceMembers } from "src/entities/SpaceMembers";
import { Users } from "src/entities/Users";
import { ACCESS_DENIED_MESSAGE, BAD_REQUEST_MESSAGE, CONFLICT_MESSAGE, CONFLICT_OWNER_MESSAGE, NOT_FOUND_RESOURCE, UNAUTHORIZED_MESSAGE } from "src/common/constant/error.message";
import { UpdateSharedspaceMemberDTO } from "./dto/update.sharedspace.member.dto";
import { Chats } from "src/entities/Chats";
import { RolesService } from "src/roles/roles.service";
import dayjs from "dayjs";
import { JOB_NAMES, JOB_STATUS, SHAREDSPACE_ROLE, SUBSCRIBEDSPACES_SORT, USER_STATUS, CHATROOM_TYPE } from "src/common/constant/constants";
import { Todos } from "src/entities/Todos";
import { JoinRequests } from "src/entities/JoinRequests";
import { Invites } from "src/entities/Invites";
import { BatchScheduler } from "src/entities/BatchScheduler";
import { uuidv7 } from "uuidv7";
import { SharedspaceFetcher } from "./sharedspaces.fetcher";
import { getFullImageUrl, stringToUUID, uuidToString } from "src/common/function/utilFunctions";
import { TSubscribedspacesSort } from "src/typings/types";
import { ChatRooms } from "src/entities/ChatRooms";
import { SharedspaceChatRooms } from "src/entities/SharedspaceChatRooms";
import { RedisClientService } from "src/redisClient/redisClient.service";
import { UpdateSharedspaceSettingsDTO } from "./dto/update.sharedspace.settings.dto";

@Injectable()
export class SharedspacesService {
  constructor(
    private dataSource: DataSource,
    @InjectRepository(Users)
    private usersRepository: Repository<Users>,
    @InjectRepository(Sharedspaces)
    private sharedspacesRepository: Repository<Sharedspaces>,
    @InjectRepository(SpaceMembers)
    private spaceMembersRepository: Repository<SpaceMembers>,
    private rolesService: RolesService,
    private redisClientService: RedisClientService,
    private sharedspaceFetcher: SharedspaceFetcher,
  ) {}

  async getSharedspace(
    SharedspaceId: string,
    UserId?: string,
  ) {
    const space = await this.sharedspaceFetcher.getSharedspaceById(SharedspaceId);

    if (!UserId && space.private) {
      throw new UnauthorizedException(UNAUTHORIZED_MESSAGE);
    }

    const userRole = await this.rolesService.requireParticipant(UserId, space.id);

    if (!userRole && space.private) {
      throw new ForbiddenException({
        message: ACCESS_DENIED_MESSAGE,
        metaData: { SharedspaceId: space.id },
      });
    }

    const isOwner = space.OwnerId === UserId;
    const isMember = isOwner || userRole?.name === SHAREDSPACE_ROLE.MEMBER;
    const isViewer = isOwner || isMember || userRole?.name === SHAREDSPACE_ROLE.VIEWER;

    return {
      ...space,
      permission: {
        isOwner,
        isMember,
        isViewer,
      },
    };
  }

  async getSubscribedspaces(
    sort: TSubscribedspacesSort,
    UserId: string,
    page = 1,
    limit = 7,
  ) {
    if (!sort || !Object.values(SUBSCRIBEDSPACES_SORT).includes(sort)) {
      sort = SUBSCRIBEDSPACES_SORT.ALL;
    }

    if (typeof page !== 'number') {
      page = 1;
    }

    const whereCondition: FindOptionsWhere<SpaceMembers> = {
      UserId,
      removedAt: IsNull(),
      Sharedspace: {
        removedAt: IsNull(),
      },
    };

    if (sort === SUBSCRIBEDSPACES_SORT.OWNED) {
      const ownerInfo = await this.rolesService.getRoleInfo(SHAREDSPACE_ROLE.OWNER);

      Object.assign(whereCondition, { RoleId: ownerInfo.id });
    }

    if (sort === SUBSCRIBEDSPACES_SORT.UNOWNED) {
      const rolesArray = await this.rolesService.getRolesArray();
      const roleIdsWithoutOwner = rolesArray
        .filter(role => role.name !== SHAREDSPACE_ROLE.OWNER)
        .map(role => role.id);
      
      Object.assign(whereCondition, { RoleId: In(roleIdsWithoutOwner) });
    }

    const user_roles = await this.spaceMembersRepository.find({
      select: {
        id: true,
        createdAt: true,
        Sharedspace: {
          id: true,
          name: true,
          private: true,
          OwnerId: true,
          Owner: {
            email: true,
            nickname: true,
            ProfileImage: {
              id: true,
              path: true,
            },
          },
        },
      },
      relations: {
        Sharedspace: {
          Owner: {
            ProfileImage: {
              Image: true,
            },
          },
        },
      },
      where: whereCondition,
      order: {
        id: 'DESC',
      },
      skip: (page - 1) * limit,
      take: limit,
    });

    const spaces = user_roles.map((spacemember) => {
      const { OwnerId, ...rest } = spacemember.Sharedspace;
      return {
        ...rest,
        Owner: {
          ...rest.Owner,
          ProfileImage: rest.Owner.ProfileImage?.path,
        },
        permission: {
          isOwner: UserId === OwnerId,
        },
      };
    });

    const totalCount = await this.spaceMembersRepository.count({
      select: { id: true },
      where: whereCondition,
    });

    return {
      spaces,
      totalCount,
    };
  }

  async createSharedspace(UserId: string) {
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();

    try {
      const SharedspaceId = uuidv7();
      const RoomId = uuidv7();

      await qr.manager.insert(Sharedspaces, {
        id: SharedspaceId,
        name: '새 스페이스',
        OwnerId: UserId,
      });

      await qr.manager.insert(ChatRooms, {
        id: RoomId,
        type: CHATROOM_TYPE.SPACE,
      });

      await qr.manager.insert(SharedspaceChatRooms, {
        id: RoomId,
        name: '일반',
        SharedspaceId,
      });
      const ownerInfo = await this.rolesService.getRoleInfo(SHAREDSPACE_ROLE.OWNER);
      
      await qr.manager.insert(SpaceMembers, {
        id: uuidv7(),
        UserId,
        SharedspaceId,
        RoleId: ownerInfo.id,
      });

      await qr.commitTransaction();

      return SharedspaceId;
    } catch (err) {
      await qr.rollbackTransaction();

      throw err;
    } finally {
      await qr.release();
    }
  }

  async updateSharedspaceSettings(
    SharedspaceId: string,
    dto: UpdateSharedspaceSettingsDTO,
    UserId: string,
  ) {
    if (!Object.keys(dto).length) {
      throw new BadRequestException(BAD_REQUEST_MESSAGE);
    }

    const isOwner = await this.rolesService.requireOwner(UserId, SharedspaceId);

    if (!isOwner) {
      throw new ForbiddenException(ACCESS_DENIED_MESSAGE);
    }

    const space = await this.sharedspaceFetcher.getSharedspaceById(SharedspaceId);

    if (
      dto.hasOwnProperty('name') &&
      space.name === dto.name
    ) {
      throw new ConflictException('동일한 이름으로 바꿀수 없습니다.');
    }

    await this.sharedspacesRepository.update({ id: SharedspaceId }, { ...dto });
    await this.sharedspaceFetcher.invalidateSharedspaceCache(SharedspaceId);
  }

  async transferSharedspaceOwner(
    SharedspaceId: string,
    dto: TransferSharedspaceOwnerDTO,
    UserId: string,
  ) {
    const { newOwnerId } = dto;

    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();

    try {
      const space = await this.sharedspaceFetcher.getSharedspaceById(SharedspaceId);

      const isOwner = await this.rolesService.requireOwner(UserId, space.id);

      if (!isOwner) {
        throw new ForbiddenException(ACCESS_DENIED_MESSAGE);
      }

      if (space.OwnerId === newOwnerId) {
        throw new ConflictException(CONFLICT_OWNER_MESSAGE);
      }

      const ownerInfo = await this.rolesService.getRoleInfo(SHAREDSPACE_ROLE.OWNER);
      const memberInfo = await this.rolesService.getRoleInfo(SHAREDSPACE_ROLE.MEMBER);

      await qr.manager.update(Sharedspaces, { id: space.id }, { OwnerId: newOwnerId });
      await qr.manager.update(SpaceMembers, { UserId: newOwnerId, SharedspaceId: space.id }, { RoleId: ownerInfo.id });
      await qr.manager.update(SpaceMembers, { UserId: space.OwnerId, SharedspaceId: space.id }, { RoleId: memberInfo.id });

      await qr.commitTransaction();

      await this.sharedspaceFetcher.invalidateSharedspaceCache(SharedspaceId);
      await this.rolesService.invalidateUserRoleCache(space.OwnerId, space.id);
      await this.rolesService.invalidateUserRoleCache(newOwnerId, space.id);
    } catch (err) {
      await qr.rollbackTransaction();

      throw err;
    } finally {
      await qr.release();
    }
  }

  async scheduleSharedspaceDeletion(
    SharedspaceId: string,
    UserId: string,
  ) {
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();

    try {
      const isOwner = await this.rolesService.requireOwner(UserId, SharedspaceId);

      if (!isOwner) {
        throw new ForbiddenException(ACCESS_DENIED_MESSAGE);
      }

      const result = await qr.manager.update(
        Sharedspaces,
        { id: SharedspaceId, removedAt: IsNull() },
        { removedAt: dayjs().toDate() }
      );

      if (!result.affected) {
        throw new ConflictException(CONFLICT_MESSAGE);
      }

      await qr.manager.insert(
        BatchScheduler,
        {
          job_name: JOB_NAMES.SHAREDSPACE_DELETE,
          job_params: JSON.stringify({ SharedspaceId }),
          status: JOB_STATUS.PENDING,
        },
      );

      await qr.commitTransaction();

      await this.sharedspaceFetcher.invalidateSharedspaceCache(SharedspaceId);
    } catch (err) {
      await qr.rollbackTransaction();

      throw err;
    } finally {
      await qr.release();
    }
  }

  async deleteSharedspace(
    TaskId: number,
    SharedspaceId: string,
  ) {
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();
    
    try {
      const result = await qr.manager.update(
        BatchScheduler,
        { id: TaskId, status: JOB_STATUS.PENDING },
        { status: JOB_STATUS.SUCCESS },
      );

      if (!result.affected) {
        return;
      }

      await qr.manager.delete(Todos, { SharedspaceId });
      await qr.manager.delete(Invites, { SharedspaceId });
      await qr.manager.delete(JoinRequests, { SharedspaceId });
      await qr.manager.delete(Chats, { SharedspaceId });
      await qr.manager.delete(SpaceMembers, { SharedspaceId });
      await qr.manager.delete(Sharedspaces, { id: SharedspaceId });
      
      await qr.commitTransaction();
    } catch (err) {
      await qr.rollbackTransaction();

      throw err;
    } finally {
      await qr.release();
    }
  }

  async getSharedspaceMembers(
    SharedspaceId: string,
    beforeUserId?: string,
    UserId?: string,
    limit = 10,
  ) {
    const cacheKey = `sharedspaceMembers:${SharedspaceId}`;

    if (!beforeUserId) {
      const cachedItem = await this.redisClientService.get(cacheKey);

      if (cachedItem) {
        return cachedItem;
      }
    }

    const space = await this.sharedspaceFetcher.getSharedspaceById(SharedspaceId);

    if (space.private) {
      const isParticipant = await this.rolesService.requireParticipant(UserId, space.id);

      if (!isParticipant) {
        throw new ForbiddenException({
          message: ACCESS_DENIED_MESSAGE,
          metaData: { SharedspaceId: space.id },
        });
      }
    }

    const memberRecords = await this.spaceMembersRepository.find({
      select: {
        id: true,
        UserId: true,
        createdAt: true,
        User: {
          email: true,
          nickname: true,
          ProfileImage: {
            id: true,
            path: true,
          },
        },
        Role: {
          name: true,
        },
      },
      where: beforeUserId ? {
        SharedspaceId: space.id,
        id: LessThan(beforeUserId),
        removedAt: IsNull(),
        User: {
          status: USER_STATUS.ACTIVE,
        },
      } : {
        SharedspaceId: space.id,
        removedAt: IsNull(),
        User: {
          status: USER_STATUS.ACTIVE,
        },
      },
      relations: {
        User: {
          ProfileImage: {
            Image: true,
          },
        },
        Role: true,
      },
      order: {
        id: 'DESC',
      },
      take: limit + 1,
    });

    const hasMoreData = memberRecords.length > limit;

    if (hasMoreData) {
      memberRecords.pop();
    }   

    const members = memberRecords.map((member) => {
      const { User, Role, ...rest } = member;
      return {
        ...rest,
        email: User.email,
        nickname: User.nickname,
        RoleName: Role.name,
        ProfileImage: User.ProfileImage?.path,
      };
    });

    if (!beforeUserId) {
      const memberCount = await this.spaceMembersRepository.count({
        where: {
          SharedspaceId: space.id,
          removedAt: IsNull(),
          User: {
            status: USER_STATUS.ACTIVE,
          },
        },
      });

      const minute = 60000;

      await this.redisClientService.set(cacheKey, { members, hasMoreData, memberCount }, 10 * minute);

      return {
        members,
        hasMoreData,
        memberCount,
      };
    }

    return {
      members,
      hasMoreData,
      memberCount: null,
    };
  }

  async updateSharedspaceMember(
    SharedspaceId: string,
    dto: UpdateSharedspaceMemberDTO,
    UserId: string,
  ) {
    const { UserId: targetUserId, RoleName } = dto;

    const isOwner = await this.rolesService.requireOwner(UserId, SharedspaceId);

    if (!isOwner) {
      throw new ForbiddenException(ACCESS_DENIED_MESSAGE);
    }

    const roleInfo = await this.rolesService.getRoleInfo(RoleName);

    if (!roleInfo || roleInfo.name === SHAREDSPACE_ROLE.OWNER) {
      throw new BadRequestException(BAD_REQUEST_MESSAGE);
    }

    const isMember = await this.spaceMembersRepository.findOne({
      select: {
        RoleId: true,
      },
      where: {
        UserId: targetUserId,
        SharedspaceId,
      }
    });

    if (!isMember) {
      throw new NotFoundException(NOT_FOUND_RESOURCE);
    }

    await this.spaceMembersRepository.update({
      UserId: targetUserId,
      SharedspaceId,
    },{
      RoleId: roleInfo.id,
    });

    await this.rolesService.invalidateUserRoleCache(targetUserId, SharedspaceId);
    await this.sharedspaceFetcher.invalidateSharedspaceMembersCache(SharedspaceId);
  }

  async leaveSharedspace(
    SharedspaceId: string,
    UserId: string,
  ) {
    const now = dayjs().toDate();

    await this.spaceMembersRepository.update(
      { UserId, SharedspaceId },
      { removedAt: now }
    );
    await this.rolesService.invalidateUserRoleCache(UserId, SharedspaceId);
    await this.sharedspaceFetcher.invalidateSharedspaceMembersCache(SharedspaceId);
  }

  async kickSharedspace(
    SharedspaceId: string,
    targetUserId: string,
    UserId: string,
  ) {
    const isOwner = await this.rolesService.requireOwner(UserId, SharedspaceId);

    if (!isOwner) {
      throw new ForbiddenException(ACCESS_DENIED_MESSAGE);
    }

    const isMember = await this.spaceMembersRepository.findOne({
      select: {
        RoleId: true,
      },
      where: {
        UserId: targetUserId,
        SharedspaceId,
      }
    });

    const ownerInfo = await this.rolesService.getRoleInfo(SHAREDSPACE_ROLE.OWNER);

    if (!isMember || isMember.RoleId === ownerInfo.id) {
      throw new NotFoundException(NOT_FOUND_RESOURCE);
    }

    const now = dayjs().toDate();

    await this.spaceMembersRepository.update(
      { UserId: targetUserId, SharedspaceId },
      { removedAt: now }
    );

    await this.rolesService.invalidateUserRoleCache(targetUserId, SharedspaceId);
    await this.sharedspaceFetcher.invalidateSharedspaceMembersCache(SharedspaceId);
  }

  async searchUsersWithParticipantStatus(
    SharedspaceId: string,
    UserId: string,
    query: string,
    beforeUserId: string,
    limit = 10,
  ) {
    const idBuffer = stringToUUID(UserId);
    const beforeUserIdBuffer = stringToUUID(beforeUserId);

    const qb1 = this.usersRepository
      .createQueryBuilder('users')
      .select([
        'users.id AS id',
        'users.email AS email',
        'users.nickname AS nickname',
      ])
      .leftJoin('users.ProfileImage', 'ProfileImage')
      .addSelect(['ProfileImage.path AS ProfileImage'])
      .where('users.email LIKE :email', { email: `${query}%` })
      .andWhere('users.status = :status1', { status1: USER_STATUS.ACTIVE })
      .andWhere('users.id != :UserId', { UserId: idBuffer });

    const qb2 = this.usersRepository
      .createQueryBuilder('users')
      .select([
        'users.id AS id',
        'users.email AS email',
        'users.nickname AS nickname',
      ])
      .leftJoin('users.ProfileImage', 'ProfileImage')
      .addSelect(['ProfileImage.path AS ProfileImage'])
      .where('users.nickname LIKE :nickname', { nickname: `${query}%` })
      .andWhere('users.status = :status2', { status2: USER_STATUS.ACTIVE })
      .andWhere('users.id != :UserId', { UserId: idBuffer });

    if (beforeUserId) {
      qb1.andWhere('users.id < :beforeUserId', { beforeUserId: beforeUserIdBuffer });
      qb2.andWhere('users.id < :beforeUserId', { beforeUserId: beforeUserIdBuffer });
    }

    const userRecords = await this.dataSource
      .createQueryBuilder()
      .select([
        'combined.id AS id',
        'combined.email AS email',
        'combined.nickname AS nickname',
        'combined.ProfileImage AS ProfileImage',
      ])
      .from(`( (${qb1.getQuery()}) UNION (${qb2.getQuery()}) )`, 'combined')
      .setParameters({ ...qb1.getParameters(), ...qb2.getParameters() })
      .orderBy('combined.id', 'DESC')
      .limit(limit + 1)
      .getRawMany();

    const hasMoreData = userRecords.length > limit;

    if (hasMoreData) {
      userRecords.pop();
    }

    const memberRecords = await this.spaceMembersRepository.find({
      select: {
        UserId: true,
      },
      where: {
        SharedspaceId,
      },
    });

    const memberSet = memberRecords.reduce((set, member) => {
      set.add(member.UserId);
      return set;
    }, new Set());

    const users = userRecords.map((user) => {
      const { id, ProfileImage, ...rest } = user;
      const transformedId = uuidToString(id);
      const url = getFullImageUrl(ProfileImage);

      return {
        ...rest,
        id: transformedId,
        ProfileImage: url,
        permission: {
          isParticipant: memberSet.has(transformedId),
        },
      };
    });

    return {
      users,
      hasMoreData,
    };
  }

  async searchMembers(
    SharedspaceId: string,
    UserId: string,
    query: string,
    beforeUserId: string,
    limit = 20,
  ) {
    const sharedspaceIdBuffer = stringToUUID(SharedspaceId);
    const idBuffer = stringToUUID(UserId);
    const beforeUserIdBuffer = stringToUUID(beforeUserId);

    const qb1 = this.spaceMembersRepository
      .createQueryBuilder('members')
      .select(['members.SharedspaceId AS SharedspaceId'])
      .leftJoin('members.User', 'User')
      .addSelect([
        'User.id AS id',
        'User.email AS email',
        'User.nickname AS nickname',
      ])
      .leftJoin('User.ProfileImage', 'ProfileImage')
      .addSelect(['ProfileImage.path AS ProfileImage'])
      .where('members.SharedspaceId = :SharedspaceId', { SharedspaceId: sharedspaceIdBuffer })
      .andWhere('User.email LIKE :email', { email: `${query}%`})
      .andWhere('User.id != :UserId', { UserId: idBuffer });

    const qb2 = this.spaceMembersRepository
      .createQueryBuilder('members')
      .select(['members.SharedspaceId AS SharedspaceId'])
      .leftJoin('members.User', 'User')
      .addSelect([
        'User.id AS id',
        'User.email AS email',
        'User.nickname AS nickname',
      ])
      .leftJoin('User.ProfileImage', 'ProfileImage')
      .addSelect(['ProfileImage.path AS ProfileImage'])
      .where('members.SharedspaceId = :SharedspaceId', { SharedspaceId: sharedspaceIdBuffer })
      .andWhere('User.nickname LIKE :nickname', { nickname: `${query}%`})
      .andWhere('User.id != :UserId', { UserId: idBuffer });

    if (beforeUserId) {
      qb1.andWhere('users.id < :beforeUserId', { beforeUserId: beforeUserIdBuffer });
      qb2.andWhere('users.id < :beforeUserId', { beforeUserId: beforeUserIdBuffer });
    }

    const memberRecords = await this.dataSource
      .createQueryBuilder()
      .select([
        'combined.id AS id',
        'combined.email AS email',
        'combined.nickname AS nickname',
        'combined.ProfileImage AS ProfileImage',
      ])
      .from(`( (${qb1.getQuery()}) UNION (${qb2.getQuery()}) )`, 'combined')
      .setParameters({ ...qb1.getParameters(), ...qb2.getParameters() })
      .orderBy('combined.id', 'DESC')
      .limit(limit + 1)
      .getRawMany();

    const hasMoreData = memberRecords.length > limit;

    if (hasMoreData) {
      memberRecords.pop();
    }

    const members = memberRecords.map((user) => {
      const { id, ProfileImage, ...rest } = user;
      const transformedId = uuidToString(id);
      const url = getFullImageUrl(ProfileImage);

      return {
        ...rest,
        id: transformedId,
        ProfileImage: url,
      };
    });

    return {
      members,
      hasMoreData,
    };
  }
}