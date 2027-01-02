import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Roles } from "src/entities/Roles";
import { Repository } from "typeorm";
import { ROLES_ARRAY_KEY } from "src/common/constant/auth.constants";
import { SpaceMembers } from "src/entities/SpaceMembers";
import { TSharedspaceRole } from "src/typings/types";
import { CACHE_EMPTY_SYMBOL, SHAREDSPACE_ROLE } from "src/common/constant/constants";
import { RedisClientService } from "src/redisClient/redisClient.service";

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Roles)
    private rolesRepository: Repository<Roles>,
    @InjectRepository(SpaceMembers)
    private spaceMembersRepository: Repository<SpaceMembers>,
    private redisClientService: RedisClientService,
  ) {}

  async getRolesArray() {
    const cacheKey = ROLES_ARRAY_KEY;

    const cachedrolesArray = await this.redisClientService.get<Pick<Roles, 'id' | 'name'>[]>(cacheKey);

    if (cachedrolesArray) {
      return cachedrolesArray;
    }

    const roles = await this.rolesRepository.find({
      select: {
        id: true,
        name: true,
      },
    });

    const rolesArray = roles.reduce((array, role) => {
      array.push({ id: role.id, name: role.name });
      return array;
    }, []) as Pick<Roles, 'id' | 'name'>[];

    if (roles) {
      await this.redisClientService.set(cacheKey, rolesArray, 0);
    }

    return rolesArray;
  }

  async getUserRole(
    UserId: string,
    SharedspaceId: string,
  ) {
    const cacheKey = `user:role:${UserId}:${SharedspaceId}`;

    const cachedUserRole = await this.redisClientService.get<Pick<SpaceMembers, 'RoleId'> | typeof CACHE_EMPTY_SYMBOL>(cacheKey);

    if (cachedUserRole) {
      return cachedUserRole === CACHE_EMPTY_SYMBOL ? null : cachedUserRole;
    }

    const userRole = await this.spaceMembersRepository.findOne({
      select: {
        RoleId: true,
      },
      where: {
        UserId,
        SharedspaceId,
      },
    });

    const minute = 60000;

    if (!userRole) {
      await this.redisClientService.set(cacheKey, CACHE_EMPTY_SYMBOL, 1 * minute);
      return null;
    }

    await this.redisClientService.set(cacheKey, userRole, 5 * minute);

    return userRole;
  }

  async invalidateUserRoleCache(
    UserId: string,
    SpaceId: string,
  ) {
    await this.redisClientService.del(`user:role:${UserId}:${SpaceId}`);
  }

  async requireRole(
    UserId: string,
    SpaceId: string,
    roles: TSharedspaceRole[],
  ) {
    if (!UserId || !SpaceId) {
      return null;
    }

    const userRole = await this.getUserRole(UserId, SpaceId);
    const rolesArray = await this.getRolesArray() as Pick<Roles, 'id' | 'name'>[];

    if (!userRole) {
      return null;
    } 

    const role = rolesArray.find(role => role.id === userRole.RoleId);

    return roles.find(r => r === role?.name) ? role : null;
  }

  async requireOwner(UserId: string, SpaceId: string) {
    return await this.requireRole(UserId, SpaceId, [
      SHAREDSPACE_ROLE.OWNER,
    ]);
  }

  async requireMember(UserId: string, SpaceId: string) {
    return await this.requireRole(UserId, SpaceId, [
      SHAREDSPACE_ROLE.OWNER,
      SHAREDSPACE_ROLE.MEMBER,
    ]);
  }

  async requireParticipant(UserId: string, SpaceId: string) {
    return await this.requireRole(UserId, SpaceId, [
      SHAREDSPACE_ROLE.OWNER,
      SHAREDSPACE_ROLE.MEMBER,
      SHAREDSPACE_ROLE.VIEWER,
    ]);
  }

  async getRoleInfo(name: TSharedspaceRole) {
    if (!Object.values(SHAREDSPACE_ROLE).includes(name)) {
      return;
    }

    const rolesArray = await this.getRolesArray();
    return rolesArray.find(role => role.name === name);
  }

  async getPermission(
    UserId: string,
    SharedspaceId: string,
  ): Promise<string[] | null> {
    const cacheKey = `user:permission:${UserId}:${SharedspaceId}`;

    const cachedUserPermission = await this.redisClientService.get<string[] | typeof CACHE_EMPTY_SYMBOL>(cacheKey);

    if (cachedUserPermission) {
      return cachedUserPermission === CACHE_EMPTY_SYMBOL ? null : cachedUserPermission;
    }

    const record = await this.spaceMembersRepository.findOne({
      select: {
        id: true,
        Role: {
          id: true,
          RolePermissions: {
            id: true,
            permission: true,
          },
        },
      },
      where: {
        UserId,
        SharedspaceId,
      },
      relations: {
        Role: {
          RolePermissions: true,
        },
      },
    });

    const minute = 60000;

    if (!record) {
      await this.redisClientService.set(cacheKey, CACHE_EMPTY_SYMBOL, 1 * minute);
      return null;
    }

    const permission = record.Role.RolePermissions.map(per => per.permission);

    await this.redisClientService.set(cacheKey, permission, 5 * minute);
    return permission;
  }

  async invalidateUserPermissionCache(
    UserId: string,
    SharedspaceId: string,
  ) {
    await this.redisClientService.del(`user:permission:${UserId}:${SharedspaceId}`);
  }
}