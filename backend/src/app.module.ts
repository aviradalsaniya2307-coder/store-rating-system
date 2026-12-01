import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaService } from './prisma.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UsersController } from './users.controller';
import { StoresController } from './stores.controller';
import { RatingsController } from './ratings.controller';
import { AdminController, OwnerController } from './admin.controller';
import { JwtGuard, RolesGuard } from './common/auth';
@Module({
  imports:[JwtModule.register({secret:process.env.JWT_SECRET||'dev-secret-change-me',signOptions:{expiresIn:'1d'}})],
  controllers:[AuthController,UsersController,StoresController,RatingsController,AdminController,OwnerController],
  providers:[PrismaService,AuthService,JwtGuard,RolesGuard]
})
export class AppModule {}
