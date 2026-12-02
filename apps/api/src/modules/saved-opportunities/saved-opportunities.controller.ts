import {
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../../common/guards/supabase-auth.guard';
import { SavedOpportunitiesService } from './saved-opportunities.service';

@Controller('opportunities')
@UseGuards(SupabaseAuthGuard)
export class SavedOpportunitiesController {
  constructor(private readonly service: SavedOpportunitiesService) {}

  @Post(':id/save')
  async save(
    @CurrentUser() user: { id: string },
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() response: Response,
  ) {
    const result = await this.service.save(user.id, id);
    return response.status(result.created ? 201 : 200).json({ saved: true });
  }

  @Delete(':id/save')
  @HttpCode(204)
  async unsave(
    @CurrentUser() user: { id: string },
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.service.unsave(user.id, id);
  }
}
