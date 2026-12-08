import { Type } from "class-transformer";
import { IsBoolean, IsOptional, IsString, MaxLength } from "class-validator";

export class UpdateSharedspaceSettingsDTO {

  @IsOptional()
  @MaxLength(30, {
    message: '$property의 길이는 $constraint1자를 넘을 수 없습니다.',
  })
  @IsString()
  name?: string;

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  private?: boolean;
}