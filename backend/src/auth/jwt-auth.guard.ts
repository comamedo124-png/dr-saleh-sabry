import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly supabase;
  constructor(config: ConfigService, private readonly prisma: PrismaService) {
    this.supabase = createClient(config.getOrThrow('SUPABASE_URL'), config.getOrThrow('SUPABASE_ANON_KEY'), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization as string | undefined;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('يجب تسجيل الدخول أولاً');
    const token = header.slice(7);
    const { data, error } = await this.supabase.auth.getUser(token);
    if (error || !data.user) throw new UnauthorizedException('جلسة الدخول غير صالحة أو منتهية');
    const profile = await this.prisma.user.findUnique({ where: { id: data.user.id } });
    if (!profile) throw new UnauthorizedException('ملف المستخدم غير موجود');
    request.user = { id: profile.id, role: profile.role };
    return true;
  }
}
