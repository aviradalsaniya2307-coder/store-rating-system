import { IsEmail, IsString, MaxLength, MinLength, Matches } from 'class-validator';
export class RegisterDto {
  @IsString() @MinLength(20) @MaxLength(60) name: string;
  @IsEmail() email: string;
  @IsString() @MaxLength(400) address: string;
  @IsString() @MinLength(8) @MaxLength(16) @Matches(/^(?=.*[A-Z])(?=.*[^A-Za-z0-9]).+$/, { message: 'Password needs an uppercase letter and a special character' }) password: string;
}
export class LoginDto {
  @IsEmail() email: string;
  @IsString() password: string;
}
export class ChangePasswordDto {
  @IsString() @MinLength(8) @MaxLength(16) @Matches(/^(?=.*[A-Z])(?=.*[^A-Za-z0-9]).+$/) password: string;
}
