import { BadRequestException, Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { IsEmail, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from './prisma.service';
import { CurrentUser, JwtGuard, Roles, RolesGuard } from './common/auth';
class CreateStoreDto {
  @IsString() @MinLength(1) @MaxLength(120) name: string;
  @IsEmail() email: string;
  @IsString() @MaxLength(400) address: string;
  @IsOptional() @Type(() => Number) @IsInt() ownerId?: number;
}
@Controller('stores') @UseGuards(JwtGuard, RolesGuard)
export class StoresController {
  constructor(private db: PrismaService) {}
  @Get()
  async list(@Query() q: any, @CurrentUser() user: any) {
    const sortFields = ['name', 'email', 'address', 'createdAt'];
    const sort = sortFields.includes(q.sort) ? q.sort : 'name';
    const search = q.search?.trim();
    const stores = await this.db.store.findMany({ where:{
      name: q.name ? { contains: q.name, mode: 'insensitive' } : undefined,
      email: q.email ? { contains: q.email, mode: 'insensitive' } : undefined,
      address: q.address ? { contains: q.address, mode: 'insensitive' } : undefined,
      ...(search ? { OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { address: { contains: search, mode: 'insensitive' } },
      ] } : {}),
    }, include:{ratings:{select:{rating:true,userId:true}},owner:{select:{id:true,name:true}}}, orderBy:{[sort]:q.order==='desc'?'desc':'asc'} });
    return stores.map(s=>({id:s.id,name:s.name,email:s.email,address:s.address,owner:s.owner,
      averageRating:s.ratings.length ? s.ratings.reduce((a,r)=>a+r.rating,0)/s.ratings.length : 0,
      submittedRating:s.ratings.find(r=>r.userId===user.sub)?.rating ?? null}));
  }
  @Post() @Roles('ADMIN')
  async create(@Body() dto: CreateStoreDto) {
    if (dto.ownerId !== undefined) {
      const owner = await this.db.user.findUnique({ where: { id: dto.ownerId }, select: { role: true } });
      if (!owner || owner.role !== 'STORE_OWNER') throw new BadRequestException('Select a valid store owner');
    }
    return this.db.store.create({ data: dto });
  }
}
