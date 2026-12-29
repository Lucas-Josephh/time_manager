import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { DailyEntriesService } from './daily-entries.service';

const at = (time: string) => new Date(`2026-12-29T${time}:00Z`);

describe('DailyEntriesService', () => {
  const times = {
    start_first: at('09:00'),
    lunch_first: at('12:30'),
    back_first: at('13:30'),
    end_first: at('17:00'),
  };
  const entry = { id: 'entry', ...times };
  const prisma = {
    dailyEntries: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn((queries: Promise<unknown>[]) =>
      Promise.all(queries),
    ),
  };
  let service: DailyEntriesService;

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((queries: Promise<unknown>[]) =>
      Promise.all(queries),
    );
    const module = await Test.createTestingModule({
      providers: [
        DailyEntriesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(DailyEntriesService);
  });

  it('creates an entry for the connected user', async () => {
    prisma.dailyEntries.create.mockResolvedValue(entry);

    await expect(service.create('user', times)).resolves.toBe(entry);
    expect(prisma.dailyEntries.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: { ...times, userId: 'user' } }),
    );
  });

  it('leaves the times that are not given empty', async () => {
    prisma.dailyEntries.create.mockResolvedValue(entry);

    await service.create('user', { start_first: times.start_first });

    expect(prisma.dailyEntries.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { start_first: times.start_first, userId: 'user' },
      }),
    );
  });

  it('only lists the entries of the user', async () => {
    prisma.dailyEntries.findMany.mockResolvedValue([entry]);
    prisma.dailyEntries.count.mockResolvedValue(1);

    await expect(service.findAll('user', {})).resolves.toEqual({
      items: [entry],
      meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
    });
    expect(prisma.dailyEntries.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user' }, skip: 0, take: 10 }),
    );
  });

  it('does not find the entry of another user', async () => {
    prisma.dailyEntries.findFirst.mockResolvedValue(null);

    await expect(service.findOne('user', 'entry')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.dailyEntries.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'entry', userId: 'user' } }),
    );
  });

  it('updates the given fields only', async () => {
    prisma.dailyEntries.findFirst.mockResolvedValue(entry);
    prisma.dailyEntries.update.mockResolvedValue(entry);

    await service.update('user', 'entry', { end_first: at('18:00') });

    expect(prisma.dailyEntries.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'entry' },
        data: { end_first: at('18:00') },
      }),
    );
  });
});
