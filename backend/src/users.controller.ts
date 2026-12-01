import { Body, Controller, Get, NotFoundException, Param, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { IsEmail, IsIn, IsString, MaxLength, MinLength, Matches } from 'class-validator';
import { PrismaService } from './prisma.service';
import { JwtGuard, Roles, RolesGuard } from './common/auth';
class CreateUserDto {
  @IsString() @MinLength(20) @MaxLength(60) name!: string;
  @IsEmail() email!: string;
  @IsString() @MaxLength(400) address!: string;
  @IsString() @MinLength(8) @MaxLength(16) @Matches(/^(?=.*[A-Z])(?=.*[^A-Za-z0-9]).+$/) password!: string;
  @IsIn(['ADMIN','USER','STORE_OWNER']) role!: 'ADMIN'|'USER'|'STORE_OWNER';
}
@Controller('users') @UseGuards(JwtGuard, RolesGuard)
export class UsersController {
  constructor(private db: PrismaService) {}
  @Get() @Roles('ADMIN')
  async list(@Query() q: any) {
    const sortFields = ['name', 'email', 'address', 'role', 'createdAt'];
    const sort = sortFields.includes(q.sort) ? q.sort : 'name';
    const users = await this.db.user.findMany({ where: {
      name: q.name ? { contains: q.name, mode: 'insensitive' } : undefined,
      email: q.email ? { contains: q.email, mode: 'insensitive' } : undefined,
      address: q.address ? { contains: q.address, mode: 'insensitive' } : undefined,
      role: ['ADMIN', 'USER', 'STORE_OWNER'].includes(q.role) ? q.role : undefined,
    }, select: { id: true, name: true, email: true, address: true, role: true, stores: {
      select: { id: true, name: true, ratings: { select: { rating: true } } },
    } }, orderBy: { [sort]: q.order === 'desc' ? 'desc' : 'asc' } });
    return users.map(({ stores, ...user }) => ({
      ...user,
      stores: stores.map(({ ratings, ...store }) => ({
        ...store,
        averageRating: ratings.length ? ratings.reduce((sum, item) => sum + item.rating, 0) / ratings.length : 0,
      })),
    }));
  }
  @Get(':id') @Roles('ADMIN')
  async details(@Param('id', ParseIntPipe) id: number) {
    const user = await this.db.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, address: true, role: true, stores: {
        select: { id: true, name: true, ratings: { select: { rating: true } } },
      } },
    });
    if (!user) throw new NotFoundException('User not found');
    return {
      ...user,
      stores: user.stores.map(({ ratings, ...store }) => ({
        ...store,
        averageRating: ratings.length ? ratings.reduce((sum, item) => sum + item.rating, 0) / ratings.length : 0,
      })),
    };
  }
  @Post() @Roles('ADMIN')
  async create(@Body() dto: CreateUserDto) {
    const bcrypt = await import('bcrypt');
    return this.db.user.create({ data:{...dto,password:await bcrypt.hash(dto.password,12)}, select:{id:true,name:true,email:true,address:true,role:true} });
  }
}
