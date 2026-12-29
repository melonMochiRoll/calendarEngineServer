import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryColumn, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { RolePermissions } from "./RolePermissions";
import { UUIDV7Transformer } from "src/common/transformer/uuidv7Transformer";
import { SpaceMembers } from "./SpaceMembers";
import { Sharedspaces } from "./Sharedspaces";

@Entity({ name: 'roles' })
export class Roles {
  @PrimaryGeneratedColumn({ type: 'int', name: 'id' })
  id: number;

  @Column({ type: 'varchar', name: 'name', length: 30 })
  name: string;

  @Column({ type: 'binary', name: 'SharedspaceId', length: 16, transformer: new UUIDV7Transformer() })
  SharedspaceId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => SpaceMembers, spaceMembers => spaceMembers.Role)
  SpaceMembers: SpaceMembers[];

  @OneToMany(() => RolePermissions, rolePermissions => rolePermissions.Role)
  RolePermissions: RolePermissions[];

  @Index('roles_SharedspaceId_fk_idx')
  @ManyToOne(() => Sharedspaces, sharedspaces => sharedspaces.Roles)
  @JoinColumn({
    name: 'SharedspaceId',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'roles_SharedspaceId_fk'
  })
  Sharedspace: Sharedspaces;
}