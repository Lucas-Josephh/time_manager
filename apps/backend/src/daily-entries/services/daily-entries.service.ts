import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { paginate } from '../../common/pagination/paginate';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateDailyEntryDto,
  QueryDailyEntriesDto,
  UpdateDailyEntryDto,
} from '../dto/daily-entries.dto';

const entryFields = {
  id: true,
  start_first: true,
  lunch_first: true,
  back_first: true,
  end_first: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.DailyEntriesSelect;

@Injectable()
export class DailyEntriesService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, dto: CreateDailyEntryDto) {
    return this.prisma.dailyEntries.create({
      data: { ...dto, userId },
      select: entryFields,
    });
  }

  findAll(userId: string, query: QueryDailyEntriesDto) {
    return paginate(query, (range) =>
      this.prisma.$transaction([
        this.prisma.dailyEntries.findMany({
          where: { userId },
          ...range,
          orderBy: [{ start_first: 'desc' }, { id: 'asc' }],
          select: entryFields,
        }),
        this.prisma.dailyEntries.count({ where: { userId } }),
      ]),
    );
  }

  async findOne(userId: string, id: string) {
    const entry = await this.prisma.dailyEntries.findFirst({
      where: { id, userId },
      select: entryFields,
    });
    if (!entry) throw new NotFoundException('daily_entry_not_found');
    return entry;
  }

  async update(userId: string, id: string, dto: UpdateDailyEntryDto) {
    await this.findOne(userId, id);
    return this.prisma.dailyEntries.update({
      where: { id },
      data: dto,
      select: entryFields,
    });
  }
}
