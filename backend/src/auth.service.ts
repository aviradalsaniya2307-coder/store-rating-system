import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from './prisma.service';
import * as bcrypt from 'bcrypt';
@Injectable()
export class AuthService {
  constructor(private db: PrismaService, private jwt: JwtService) {}
  async register(dto: any) {
    if (await this.db.user.findUnique({ where: { email: dto.email } })) throw new ConflictException('Email already registered');
    const user = await this.db.user.create({ data: { ...dto, password: await bcrypt.hash(dto.password, 12), role: 'USER' }, select: { id:true,name:true,email:true,address:true,role:true } });
    return user;
  }
  async login(dto: any) {
    const user = await this.db.user.findUnique({ where: { email: dto.email } });
    if (!user || !(await bcrypt.compare(dto.password, user.password))) throw new UnauthorizedException('Invalid email or password');
    const accessToken = await this.jwt.signAsync({ sub: user.id, role: user.role, email: user.email });
    return { accessToken, user: { id:user.id,name:user.name,email:user.email,role:user.role } };
  }
  async changePassword(id: number, password: string) {
    await this.db.user.update({ where: { id }, data: { password: await bcrypt.hash(password, 12) } });
    return { message: 'Password updated' };
  }
}
