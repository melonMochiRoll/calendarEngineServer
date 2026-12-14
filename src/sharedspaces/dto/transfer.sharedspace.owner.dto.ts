import { IsNotEmpty, IsString, IsUUID } from "class-validator";

export class TransferSharedspaceOwnerDTO {
  
  @IsNotEmpty()
  @IsUUID(7)
  newOwnerId: string;
}