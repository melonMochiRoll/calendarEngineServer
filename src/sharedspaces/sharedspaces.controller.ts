import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { SharedspacesService } from "./sharedspaces.service";
import { TransferSharedspaceOwnerDTO } from "./dto/transfer.sharedspace.owner.dto";
import { UserId } from "src/common/decorator/userId.decorator";
import { Users } from "src/entities/Users";
import { UpdateSharedspaceMemberDTO } from "./dto/update.sharedspace.member.dto";
import { JwtAuthGuard, PublicAuthGuard } from "src/auth/authGuard/jwt.auth.guard";
import { CSRFAuthGuard } from "src/auth/authGuard/csrf.auth.guard";
import { UUIDv7ValidationPipe } from "src/common/pipe/uuidv7.validation.pipe";
import { TSubscribedspacesSort } from "src/typings/types";
import { UUIDv7OrEmptyPipe } from "src/common/pipe/uuidv7OrEmpty.pipe";
import { UpdateSharedspaceSettingsDTO } from "./dto/update.sharedspace.settings.dto";

@Controller('api/sharedspaces')
export class SharedspacesController {
  constructor(
    private sharedspacesService: SharedspacesService,
  ) {}

  @UseGuards(PublicAuthGuard)
  @Get(':SharedspaceId/view')
  getSharedspace(
    @Param('SharedspaceId', UUIDv7ValidationPipe) SharedspaceId: string,
    @UserId() UserId: string | null,
  ) {
    return this.sharedspacesService.getSharedspace(SharedspaceId, UserId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('subscribed')
  getSubscribedspaces(
    @Query('sort') sort: TSubscribedspacesSort,
    @Query('page', ParseIntPipe) page: number,
    @UserId() UserId: string,
  ) {
    return this.sharedspacesService.getSubscribedspaces(sort, UserId, page);
  }

  @UseGuards(JwtAuthGuard, CSRFAuthGuard)
  @Post()
  createSharedspace(@UserId() UserId: string) {
    return this.sharedspacesService.createSharedspace(UserId);
  }

  @UseGuards(JwtAuthGuard, CSRFAuthGuard)
  @Patch(':SharedspaceId/settings')
  updateSharedspaceSettings(
    @Param('SharedspaceId', UUIDv7ValidationPipe) SharedspaceId: string,
    @Body() dto: UpdateSharedspaceSettingsDTO,
    @UserId() UserId: string,
  ) {
    return this.sharedspacesService.updateSharedspaceSettings(SharedspaceId, dto, UserId);
  }

  @UseGuards(JwtAuthGuard, CSRFAuthGuard)
  @Patch(':SharedspaceId/owner')
  transferSharedspaceOwner(
    @Param('SharedspaceId', UUIDv7ValidationPipe) SharedspaceId: string,
    @Body() dto: TransferSharedspaceOwnerDTO,
    @UserId() UserId: string,
  ) {
    return this.sharedspacesService.transferSharedspaceOwner(SharedspaceId, dto, UserId);
  }

  @UseGuards(JwtAuthGuard, CSRFAuthGuard)
  @Delete(':SharedspaceId')
  scheduleSharedspaceDeletion(
    @Param('SharedspaceId', UUIDv7ValidationPipe) SharedspaceId: string,
    @UserId() UserId: string,
  ) {
    return this.sharedspacesService.scheduleSharedspaceDeletion(SharedspaceId, UserId);
  }

  @UseGuards(PublicAuthGuard)
  @Get(':SharedspaceId/members')
  getSharedspaceMembers(
    @Param('SharedspaceId', UUIDv7ValidationPipe) SharedspaceId: string,
    @Query('before', UUIDv7OrEmptyPipe) beforeUserId: string,
    @UserId() UserId: string | null,
  ) {
    return this.sharedspacesService.getSharedspaceMembers(SharedspaceId, beforeUserId, UserId)
  }

  @UseGuards(JwtAuthGuard, CSRFAuthGuard)
  @Patch(':SharedspaceId/members')
  updateSharedspaceMember(
    @Param('SharedspaceId', UUIDv7ValidationPipe) SharedspaceId: string,
    @Body() dto: UpdateSharedspaceMemberDTO,
    @UserId() UserId: string,
  ) {
    return this.sharedspacesService.updateSharedspaceMember(SharedspaceId, dto, UserId);
  }

  @UseGuards(JwtAuthGuard, CSRFAuthGuard)
  @Delete(':SharedspaceId/members/me')
  leaveSharedspace(
    @Param('SharedspaceId', UUIDv7ValidationPipe) SharedspaceId: string,
    @UserId() UserId: string,
  ) {
    return this.sharedspacesService.leaveSharedspace(SharedspaceId, UserId);
  }

  @UseGuards(JwtAuthGuard, CSRFAuthGuard)
  @Delete(':SharedspaceId/members/:id')
  kickSharedspace(
    @Param('SharedspaceId', UUIDv7ValidationPipe) SharedspaceId: string,
    @Param('id', UUIDv7ValidationPipe) targetUserId: string,
    @UserId() UserId: string,
  ) {
    return this.sharedspacesService.kickSharedspace(SharedspaceId, targetUserId, UserId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':SharedspaceId/users/search')
  searchUsersWithParticipantStatus(
    @Param('SharedspaceId', UUIDv7ValidationPipe) SharedspaceId: string,
    @Query('query') query: string,
    @Query('before', UUIDv7OrEmptyPipe) beforeUserId: string,
    @UserId() UserId: string,
  ) {
    return this.sharedspacesService.searchUsersWithParticipantStatus(SharedspaceId, UserId, query, beforeUserId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':SharedspaceId/members/search')
  searchMembers(
    @Param('SharedspaceId', UUIDv7ValidationPipe) SharedspaceId: string,
    @Query('query') query: string,
    @Query('before', UUIDv7OrEmptyPipe) beforeUserId: string,
    @UserId() UserId: string,
  ) {
    return this.sharedspacesService.searchMembers(SharedspaceId, UserId, query, beforeUserId);
  }
}