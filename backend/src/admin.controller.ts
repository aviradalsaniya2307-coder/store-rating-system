import { Controller, Get, UseGuards } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { CurrentUser, JwtGuard, Roles, RolesGuard } from './common/auth';
@Controller('admin') @UseGuards(JwtGuard, RolesGuard) @Roles('ADMIN')
export class AdminController {
  constructor(private db: PrismaService) {}
  @Get('stats')
  async stats() {
    const [users,stores,ratings]=await Promise.all([this.db.user.count(),this.db.store.count(),this.db.rating.count()]);
    return {users,stores,ratings};
  }
}
@Controller('owner') @UseGuards(JwtGuard, RolesGuard) @Roles('STORE_OWNER')
export class OwnerController {
  constructor(private db: PrismaService) {}
  @Get('dashboard')
  async dashboard(@CurrentUser() user:any) {
    const stores=await this.db.store.findMany({where:{ownerId:user.sub},include:{ratings:{include:{user:{select:{id:true,name:true,email:true,address:true}}}}}});
    return stores.map(s=>({id:s.id,name:s.name,address:s.address,averageRating:s.ratings.length?s.ratings.reduce((a,r)=>a+r.rating,0)/s.ratings.length:0,ratings:s.ratings}));
  }
}
