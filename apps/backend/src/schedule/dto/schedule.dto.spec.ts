import { BadRequestException, ValidationPipe } from '@nestjs/common';
import {
  CreateScheduleDto,
  QueryScheduleDto,
  UpdateScheduleDto,
} from './schedule.dto';
import { validationOptions } from '../../common/validation/validation.config';

function validDay() {
  return {
    startTime: '09:00',
    lunchTime: '12:30',
    backToWorkTime: '13:30',
    endTime: '17:00',
  };
}

function validSchedule() {
  return {
    name: 'Matin',
    weeklySchedule: {
      MONDAY: [validDay()] as Record<string, unknown>[],
      TUESDAY: [] as Record<string, unknown>[],
      WEDNESDAY: [] as Record<string, unknown>[],
      THURSDAY: [] as Record<string, unknown>[],
      FRIDAY: [] as Record<string, unknown>[],
      SATURDAY: [] as Record<string, unknown>[],
      SUNDAY: [] as Record<string, unknown>[],
    },
  };
}

// Exercise transformation and nested validation as an incoming request would.
const pipe = new ValidationPipe(validationOptions);
const create = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: CreateScheduleDto });
const update = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: UpdateScheduleDto });
const query = (value: unknown) =>
  pipe.transform(value, { type: 'query', metatype: QueryScheduleDto });

describe('Schedule DTO validation', () => {
  describe('creation', () => {
    it('accepts a complete week and trims its name', async () => {
      const result = await create({ ...validSchedule(), name: '  Matin  ' });
      expect(result.name).toBe('Matin');
      expect(result.weeklySchedule.MONDAY).toEqual([validDay()]);
      expect(result.weeklySchedule.TUESDAY).toEqual([]);
    });

    it.each([undefined, null, '', '   ', 12, 'a'.repeat(256)])(
      'rejects an invalid name: %p',
      async (name) => {
        await expect(
          create({ ...validSchedule(), name }),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('accepts a name at the maximum length', async () => {
      await expect(
        create({ ...validSchedule(), name: 'a'.repeat(255) }),
      ).resolves.toBeDefined();
    });

    it.each([undefined, null, [], 'week'])(
      'rejects an invalid week: %p',
      async (weeklySchedule) => {
        await expect(
          create({ name: 'Matin', weeklySchedule }),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('rejects the former numeric weekday keys', async () => {
      const body = validSchedule();
      const numericWeek = Object.fromEntries(
        Object.values(body.weeklySchedule).map((day, index) => [
          String(index + 1),
          day,
        ]),
      );
      await expect(
        create({ ...body, weeklySchedule: numericWeek }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it.each([
      'MONDAY',
      'TUESDAY',
      'WEDNESDAY',
      'THURSDAY',
      'FRIDAY',
      'SATURDAY',
      'SUNDAY',
    ] as const)(
      'requires weekday %s even when it is a day off',
      async (day) => {
        const body = validSchedule();
        Reflect.deleteProperty(body.weeklySchedule, day);
        await expect(create(body)).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it.each([null, {}, '09:00', 9, [validDay(), validDay()]])(
      'rejects a day that is not a single-entry list: %p',
      async (day) => {
        const body = validSchedule();
        await expect(
          create({
            ...body,
            weeklySchedule: { ...body.weeklySchedule, MONDAY: [day] },
          }),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('accepts a continuous day without a break', async () => {
      const body = validSchedule();
      body.weeklySchedule.MONDAY = [{ startTime: '09:00', endTime: '17:00' }];
      body.weeklySchedule.TUESDAY = [
        {
          startTime: '09:00',
          lunchTime: null,
          backToWorkTime: null,
          endTime: '17:00',
        },
      ];
      await expect(create(body)).resolves.toBeDefined();
    });

    it.each(['0:00', '9:00', '09:00', '23:59'])(
      'accepts a valid time: %s',
      async (time) => {
        const body = validSchedule();
        body.weeklySchedule.MONDAY = [{ startTime: time, endTime: '23:59' }];
        if (time === '23:59') {
          body.weeklySchedule.MONDAY = [{ startTime: '23:00', endTime: time }];
        }
        await expect(create(body)).resolves.toBeDefined();
      },
    );

    it.each(['24:00', '09:60', '9:0', '09:00:00', '', 900])(
      'rejects invalid times in every field: %p',
      async (time) => {
        const body = validSchedule();
        for (const field of [
          'startTime',
          'lunchTime',
          'backToWorkTime',
          'endTime',
        ]) {
          const day = { ...validDay(), [field]: time };
          await expect(
            create({
              ...body,
              weeklySchedule: { ...body.weeklySchedule, MONDAY: [day] },
            }),
          ).rejects.toBeInstanceOf(BadRequestException);
        }
      },
    );

    it.each([null, undefined])(
      'requires startTime and endTime: %p',
      async (time) => {
        const body = validSchedule();
        for (const field of ['startTime', 'endTime']) {
          const day = { ...validDay(), [field]: time };
          await expect(
            create({
              ...body,
              weeklySchedule: { ...body.weeklySchedule, MONDAY: [day] },
            }),
          ).rejects.toBeInstanceOf(BadRequestException);
        }
      },
    );

    it('requires lunchTime and backToWorkTime together', async () => {
      const body = validSchedule();
      for (const day of [
        { ...validDay(), backToWorkTime: null },
        { ...validDay(), lunchTime: undefined },
      ]) {
        await expect(
          create({
            ...body,
            weeklySchedule: { ...body.weeklySchedule, MONDAY: [day] },
          }),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
    });

    it('rejects a creator supplied in the request body', async () => {
      await expect(
        create({ ...validSchedule(), createdByUserId: 'someone-else' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects unexpected weekdays and day properties', async () => {
      const body = validSchedule();
      await expect(
        create({
          ...body,
          weeklySchedule: { ...body.weeklySchedule, '8': [] },
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        create({
          ...body,
          weeklySchedule: {
            ...body.weeklySchedule,
            MONDAY: [{ ...validDay(), extra: true }],
          },
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('partial update', () => {
    it.each([
      {},
      { name: 'Soir' },
      { weeklySchedule: validSchedule().weeklySchedule },
    ])('accepts omitted fields: %p', async (body) => {
      await expect(update(body)).resolves.toBeDefined();
    });

    it('still requires every weekday when the week is supplied', async () => {
      await expect(
        update({ weeklySchedule: { MONDAY: [] } }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('still validates supplied names and nested times', async () => {
      await expect(update({ name: '   ' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      const week = validSchedule().weeklySchedule;
      week.MONDAY = [{ ...validDay(), endTime: '25:00' }];
      await expect(update({ weeklySchedule: week })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('timezone and time semantics', () => {
    it.each(['Europe/Paris', 'UTC', 'America/New_York'])(
      'accepts explicit zone %s',
      async (timezone) => {
        await expect(
          create({ ...validSchedule(), timezone }),
        ).resolves.toBeDefined();
      },
    );
    it('rejects an unknown zone', async () => {
      await expect(
        create({ ...validSchedule(), timezone: 'Paris/Invalid' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
    it('rejects a break outside the working day', async () => {
      const body = validSchedule();
      body.weeklySchedule.MONDAY = [{ ...validDay(), lunchTime: '18:00' }];
      await expect(create(body)).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        update({ weeklySchedule: body.weeklySchedule }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
    it('rejects an overnight day and the removed endsNextDay option', async () => {
      const body = validSchedule();
      body.weeklySchedule.MONDAY = [{ startTime: '22:00', endTime: '06:00' }];
      await expect(create(body)).rejects.toBeInstanceOf(BadRequestException);
      Object.assign(body.weeklySchedule.MONDAY[0], { endsNextDay: true });
      await expect(create(body)).rejects.toBeInstanceOf(BadRequestException);
    });
    it('formats custom rules using the shared error-code pipeline', async () => {
      await expect(
        create({ ...validSchedule(), timezone: 'Invalid/Zone' }),
      ).rejects.toMatchObject({
        response: {
          message: 'validation_failed',
          data: {
            errors: { timezone: { messages: ['invalid_schedule_timezone'] } },
          },
        },
      });

      const body = validSchedule();
      body.weeklySchedule.MONDAY = [{ ...validDay(), endTime: '08:00' }];
      await expect(create(body)).rejects.toMatchObject({
        response: {
          message: 'validation_failed',
          data: {
            errors: {
              'weeklySchedule[MONDAY][0][endTime]': {
                messages: ['schedule_time_out_of_order'],
              },
            },
          },
        },
      });
    });
    it('rejects zero duration', async () => {
      const body = validSchedule();
      body.weeklySchedule.MONDAY = [{ startTime: '09:00', endTime: '09:00' }];
      await expect(create(body)).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  it('reports every out-of-order time of a day through the validation pipe', async () => {
    const body = validSchedule();
    body.weeklySchedule.MONDAY = [
      {
        startTime: '09:00',
        lunchTime: '08:00',
        backToWorkTime: '07:00',
        endTime: '17:00',
      },
    ];
    await expect(create(body)).rejects.toMatchObject({
      response: {
        message: 'validation_failed',
        data: {
          errors: {
            'weeklySchedule[MONDAY][0][lunchTime]': {
              messages: ['schedule_time_out_of_order'],
            },
            'weeklySchedule[MONDAY][0][backToWorkTime]': {
              messages: ['schedule_time_out_of_order'],
            },
          },
        },
      },
    });
  });

  describe('list query', () => {
    it('converts pagination strings to numbers and trims filters', async () => {
      const result = await query({
        page: '2',
        limit: '20',
        name: ' Matin ',
        createdBy: ' user-1 ',
      });
      expect(result).toMatchObject({
        page: 2,
        limit: 20,
        name: 'Matin',
        createdBy: 'user-1',
      });
    });

    it('accepts omitted pagination and filters', async () => {
      await expect(query({})).resolves.toBeDefined();
    });

    it.each([
      { page: '0' },
      { page: '1.5' },
      { page: 'abc' },
      { limit: '0' },
      { limit: '101' },
      { limit: '2.5' },
      { name: '   ' },
      { createdBy: '' },
    ])('rejects invalid query parameters: %p', async (filters) => {
      await expect(query(filters)).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
