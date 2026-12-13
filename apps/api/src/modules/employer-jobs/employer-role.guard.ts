import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { SupabaseService } from '../../supabase/supabase.service';

@Injectable()
export class EmployerRoleGuard implements CanActivate {
  constructor(private readonly supabase: SupabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      user?: { id?: string };
    }>();
    const user = request.user;
    if (!user?.id) throw new ForbiddenException('Authenticated user required');
    const { data, error } = await this.supabase
      .getAdminClient()
      .from('profiles')
      .select('user_type')
      .eq('id', user.id)
      .maybeSingle();
    if (error)
      throw new InternalServerErrorException('Could not verify employer role');
    if (String(data?.user_type ?? '').trim().toLowerCase() !== 'employer')
      throw new ForbiddenException('Employer account required');
    return true;
  }
}
