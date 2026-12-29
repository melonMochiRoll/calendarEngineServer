import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn } from "typeorm";
import { UUIDV7Transformer } from "src/common/transformer/uuidv7Transformer";
import { Roles } from "./Roles";

@Entity({ name: 'role_permissions' })
export class RolePermissions {
  @PrimaryColumn({ type: 'binary', name: 'id', length: 16, transformer: new UUIDV7Transformer() })
  id: string;

  @Column({ type: 'binary', name: 'RoleId', length: 16, transformer: new UUIDV7Transformer() })
  RoleId: string;

  @Column({ type: 'varchar', name: 'permission', length: 50 })
  permission: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Index('role_permissions_RoleId_fk_idx')
  @ManyToOne(() => Roles, roles => roles.RolePermissions)
  @JoinColumn({
    name: 'RoleId',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'role_permissions_RoleId_fk'
  })
  Role: Roles;
}