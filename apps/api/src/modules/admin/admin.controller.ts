import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { SupabaseAuthGuard } from '../../common/guards/supabase-auth.guard';
import { AdminGuard } from '../../common/guards/admin.guard';
import type { PlatformSettings } from './platform-settings';

@Controller('admin')
@UseGuards(SupabaseAuthGuard, AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('analytics')
  async getAnalytics() {
    return this.adminService.getPlatformAnalytics();
  }

  @Get('jobs')
  getJobs(@Query('source') source?: string) {
    return this.adminService.getJobs(source);
  }

  @Delete('jobs/:id')
  deleteJob(@Param('id') id: string) {
    return this.adminService.deleteJob(id);
  }

  @Get('settings')
  getSettings() {
    return this.adminService.getPlatformSettings();
  }

  @Post('settings')
  updateSettings(@Body() body: Partial<PlatformSettings>) {
    return this.adminService.updatePlatformSettings(body);
  }

  @Get('users')
  async getUsers() {
    return this.adminService.getUsers();
  }

  @Post('users')
  async createUser(
    @Body() body: { email: string; fullName: string; password?: string },
  ) {
    return this.adminService.createUser(
      body.email,
      body.fullName,
      body.password,
    );
  }

  @Patch('users/:id')
  async updateUser(
    @Param('id') id: string,
    @Body() body: { fullName?: string; isAdmin?: boolean; userType?: string },
  ) {
    return this.adminService.updateUser(id, body);
  }

  @Delete('users/:id')
  async deleteUser(@Param('id') id: string) {
    return this.adminService.deleteUser(id);
  }

  @Patch('users/:id/plan')
  async updatePlan(@Param('id') id: string, @Body() body: { plan: string }) {
    return this.adminService.updateUserPlan(id, body.plan);
  }

}
