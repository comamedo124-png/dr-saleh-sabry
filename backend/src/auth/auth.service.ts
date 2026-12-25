import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  private readonly supabase: SupabaseClient;
  constructor(private readonly prisma: PrismaService, config: ConfigService) {
    this.supabase = createClient(
      config.getOrThrow<string>('SUPABASE_URL'),
      config.getOrThrow<string>('SUPABASE_ANON_KEY'),
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }

  async register(dto: { email: string; password: string; fullName?: string; phone?: string }) {
    const { data, error } = await this.supabase.auth.signUp({
      email: dto.email, password: dto.password,
      options: { data: { full_name: dto.fullName ?? '', phone: dto.phone ?? '' } },
    });
    if (error) throw new ConflictException(error.message);
    if (data.user) {
      await this.prisma.user.upsert({
        where: { id: data.user.id },
        create: { id: data.user.id, fullName: dto.fullName ?? null, phone: dto.phone ?? null },
        update: { fullName: dto.fullName ?? null, phone: dto.phone ?? null },
      });
    }
    return { session: data.session, user: data.user };
  }

  async login(dto: { email: string; password: string }) {
    const { data, error } = await this.supabase.auth.signInWithPassword({
      email: dto.email, password: dto.password,
    });
    if (error || !data.session || !data.user) throw new UnauthorizedException('بيانات تسجيل الدخول غير صحيحة');
    const profile = await this.prisma.user.findUnique({ where: { id: data.user.id } });
    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresIn: data.session.expires_in,
      tokenType: 'Bearer',
      user: profile,
    };
  }

  async refresh(dto: { refreshToken: string }) {
    const { data, error } = await this.supabase.auth.refreshSession({
      refresh_token: dto.refreshToken,
    });
    if (error || !data.session || !data.user) {
      throw new UnauthorizedException('جلسة الدخول منتهية؛ سجّل الدخول مجددًا');
    }
    const profile = await this.prisma.user.findUnique({ where: { id: data.user.id } });
    if (!profile) throw new UnauthorizedException('ملف المستخدم غير موجود');
    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresIn: data.session.expires_in,
      tokenType: 'Bearer',
      user: profile,
    };
  }
}
