import { Controller, Get, UseGuards } from '@nestjs/common';
import { SupabaseAuthGuard } from '../../common/guards/supabase-auth.guard';
import { AdminGuard } from '../../common/guards/admin.guard';
import { AdminQualityService } from './admin-quality.service';

@Controller('admin')
@UseGuards(SupabaseAuthGuard, AdminGuard)
export class AdminQualityController {
  constructor(private readonly adminQualityService: AdminQualityService) {}

  @Get('quality-stats')
  getQualityStats() {
    return this.adminQualityService.getQualityStats();
  }
}
