import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsEmail, IsString, Matches, MaxLength, Length } from "class-validator";
import { applyDecorators } from "@nestjs/common";

const trim = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;
const field = () =>
  applyDecorators(ApiProperty(), Transform(trim), IsString(), Length(1, 120));

export class Email {
  @ApiProperty()
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;
}
export class Login extends Email {
  @ApiProperty({ format: "password", minLength: 8, maxLength: 128 })
  @IsString()
  @Length(8, 128)
  password!: string;
}
export class Registration extends Login {
  @field() name!: string;
  @field() company!: string;
  @field() position!: string;
  @field() department!: string;
  @field() @Matches(/^\+?[0-9]{8,15}$/) phone!: string;
  @ApiProperty({ format: "password" }) @IsString() confirm!: string;
}
export class Code extends Email {
  @ApiProperty() @IsString() @Matches(/^\d{6}$/) code!: string;
}
export class Reset extends Code {
  @ApiProperty({ format: "password" })
  @IsString()
  @Length(8, 128)
  password!: string;
  @ApiProperty({ format: "password" }) @IsString() confirm!: string;
}

export class ChangePassword {
  @ApiProperty({format:"password"}) @IsString() @Length(8,128) current!:string;
  @ApiProperty({format:"password"}) @IsString() @Length(8,128) password!:string;
  @ApiProperty({format:"password"}) @IsString() @Length(8,128) confirm!:string;
}
