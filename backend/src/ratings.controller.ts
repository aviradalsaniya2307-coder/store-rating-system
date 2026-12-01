import { Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { IsInt, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from './prisma.service';
import { CurrentUser, JwtGuard, Roles, RolesGuard } from './common/auth';
class RatingDto { @Type(()=>Number) @IsInt() @Min(1) @Max(5) rating: number; }
@Controller('ratings') @UseGuards(JwtGuard, RolesGuard)
export class RatingsController {
  constructor(private db: PrismaService) {}
  @Post(':storeId') @Roles('USER')
  async upsert(@CurrentUser() user:any,@Param('storeId',ParseIntPipe) storeId:number,@Body() dto:RatingDto) {
    return this.db.rating.upsert({where:{userId_storeId:{userId:user.sub,storeId}},create:{userId:user.sub,storeId,rating:dto.rating},update:{rating:dto.rating}});
  }
  @Get('mine') @Roles('USER')
  mine(@CurrentUser() user:any) { return this.db.rating.findMany({where:{userId:user.sub},include:{store:true}}); }
}
