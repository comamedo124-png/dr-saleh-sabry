import { SetMetadata } from '@nestjs/common';
export const ROLES_KEY = 'roles';
export type AppRole = 'CUSTOMER' | 'PHARMACIST' | 'ADMIN';
export const Roles = (...roles: AppRole[]) => SetMetadata(ROLES_KEY, roles);
