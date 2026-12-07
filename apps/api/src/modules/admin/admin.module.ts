import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminQualityController } from './admin-quality.controller';
import { AdminQualityService } from './admin-quality.service';

@Module({
  controllers: [AdminController, AdminQualityController],
  providers: [AdminService, AdminQualityService],
})
export class AdminModule {}
