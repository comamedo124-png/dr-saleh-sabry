import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}
  findAll() { return this.prisma.category.findMany({ orderBy: { nameAr: 'asc' } }); }
  create(dto: CreateCategoryDto) { return this.prisma.category.create({ data: { nameAr: dto.nameAr, description: dto.description } }); }
}
