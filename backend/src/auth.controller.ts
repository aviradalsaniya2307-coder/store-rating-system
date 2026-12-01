import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto, ChangePasswordDto } from './auth.dto';
import { CurrentUser, JwtGuard } from './common/auth';
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}
  @Post('register') register(@Body() dto: RegisterDto) { return this.auth.register(dto); }
  @Post('login') login(@Body() dto: LoginDto) { return this.auth.login(dto); }
  @UseGuards(JwtGuard) @Post('change-password')
  change(@CurrentUser() user, @Body() dto: ChangePasswordDto) { return this.auth.changePassword(user.sub, dto.password); }
}
