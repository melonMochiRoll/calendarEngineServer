import { Type } from "class-transformer";
import { IsBoolean, IsNotEmpty, IsString, MaxLength } from "class-validator";

export class UpdateSharedspaceSettingsDTO {

  @IsNotEmpty()
  @MaxLength(30, {
    message: '$property의 길이는 $constraint1자를 넘을 수 없습니다.',
  })
  @IsString()
  name?: string;

  @IsBoolean()
  @Type(() => Boolean)
  private?: boolean;
}