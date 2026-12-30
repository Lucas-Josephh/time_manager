import { ScheduleUsersController } from '../src/schedule/controllers/schedule-users.controller';
import { ScheduleAssignmentController } from '../src/schedule/controllers/schedule-assignment.controller';
import { ScheduleAssignmentService } from '../src/schedule/services/assignment/schedule-assignment.service';
import { ScheduleController } from '../src/schedule/controllers/schedule.controller';
import { ScheduleService } from '../src/schedule/services/schedule.service';
import { UserController } from '../src/user/controllers/user.controller';
import { UserService } from '../src/user/services/user.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuthService } from '../src/auth/auth.service';
import { AppController } from '../src/app.controller';
import { ClockController } from '../src/clock/controllers/clock.controller';
import { ClockService } from '../src/clock/services/clock.service';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { TeamController } from '../src/team/controllers/team.controller';
import { TeamService } from '../src/team/services/team.service';
import { TeamGroupsService } from '../src/team/services/team-groups.service';
import { OrganizationController } from '../src/organization/controllers/organization.controller';
import { OrganizationService } from '../src/organization/services/organization.service';

describe('Shared API documentation', () => {
  it('documents real envelopes, relations, filters and reusable errors', async () => {
    const module = await Test.createTestingModule({
      controllers: [
        TeamController,
        OrganizationController,
        UserController,
        AppController,
        ScheduleController,
        ScheduleAssignmentController,
        ScheduleUsersController,
        ClockController,
      ],
      providers: [
        { provide: ClockService, useValue: {} },
        { provide: ScheduleAssignmentService, useValue: {} },
        { provide: ScheduleService, useValue: {} },
        { provide: PrismaService, useValue: {} },
        { provide: AuthService, useValue: {} },
        { provide: TeamService, useValue: {} },
        { provide: TeamGroupsService, useValue: {} },
        { provide: UserService, useValue: {} },
        { provide: OrganizationService, useValue: {} },
      ],
    }).compile();
    const app = module.createNestApplication();
    app.setGlobalPrefix('api');
    try {
      await app.init();
      const document = SwaggerModule.createDocument(
        app,
        new DocumentBuilder().build(),
      );
      const schedules = document.paths['/api/schedule'];
      expect(document.paths['/api/clock'].get?.responses).toHaveProperty('200');
      expect(
        document.paths['/api/clock/summary'].get?.responses,
      ).toHaveProperty('200');
      expect(
        document.paths['/api/clock/sessions'].get?.responses,
      ).toHaveProperty('200');
      const clockIn = document.paths['/api/clock/sessions'].post;
      expect(clockIn?.responses).toHaveProperty('201');
      expect(clockIn?.responses).toHaveProperty('409');
      const clockOut = document.paths['/api/clock/sessions/{id}/end'].put;
      expect(clockOut?.responses).toHaveProperty('200');
      expect(clockOut?.responses).toHaveProperty('404');
      expect(document.components?.schemas?.ClockSessionDto).toMatchObject({
        required: ['id', 'startedAt', 'endedAt'],
      });
      const schedule = document.paths['/api/schedule/{id}'];
      for (const operation of [
        schedules.get,
        schedules.post,
        schedule.get,
        schedule.patch,
      ]) {
        expect(operation?.tags).toContain('Schedule');
        expect(operation?.summary).toBeTruthy();
        expect(operation?.description).toBeTruthy();
        for (const status of ['401', '403', '500']) {
          expect(operation?.responses).toHaveProperty(status);
        }
      }
      expect(schedules.post?.requestBody).toMatchObject({
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/CreateScheduleDto' },
          },
        },
      });
      expect(schedules.get?.parameters).toEqual(
        expect.arrayContaining(
          ['page', 'limit', 'name', 'createdBy'].map((name) =>
            expect.objectContaining({ name, in: 'query', required: false }),
          ),
        ),
      );
      expect(schedules.get?.responses['200']).toMatchObject({
        content: {
          'application/json': {
            schema: {
              properties: {
                data: { $ref: '#/components/schemas/ScheduleListDto' },
              },
            },
          },
        },
      });
      expect(schedule.get?.responses).not.toHaveProperty('404');
      expect(schedule.get?.responses['200']).toMatchObject({
        content: {
          'application/json': {
            schema: {
              properties: {
                data: {
                  oneOf: [
                    { $ref: '#/components/schemas/ScheduleResponseDto' },
                    { type: 'object', additionalProperties: false },
                  ],
                },
              },
            },
          },
        },
      });
      expect(schedule.patch?.responses).toHaveProperty('404');
      expect(schedule.patch?.responses['409']).toMatchObject({
        content: {
          'application/json': {
            schema: {
              properties: {
                message: {
                  enum: expect.arrayContaining(['concurrent_modification']),
                },
              },
            },
          },
        },
      });
      const assign = document.paths['/api/schedule/{id}/assignments'].post;
      expect(assign?.requestBody).toMatchObject({
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/AssignScheduleDto' },
          },
        },
      });
      for (const status of ['201', '400', '401', '403', '404', '409']) {
        expect(assign?.responses).toHaveProperty(status);
      }
      expect(document.components?.schemas?.AssignScheduleDto).toMatchObject({
        required: ['userIds'],
        properties: {
          userIds: { minItems: 1, maxItems: 500 },
          effectiveFrom: { format: 'date-time' },
        },
      });
      expect(
        document.paths['/api/schedule/users/{userId}/assignments'].get
          ?.parameters,
      ).toEqual(
        expect.arrayContaining(
          ['page', 'limit'].map((name) =>
            expect.objectContaining({ name, in: 'query', required: false }),
          ),
        ),
      );
      expect(
        document.paths['/api/schedule/users/{userId}'].get?.parameters,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'at', in: 'query', required: false }),
        ]),
      );
      for (const path of [
        '/api/schedule/users/{userId}',
        '/api/schedule/users/{userId}/assignments',
      ]) {
        expect(document.paths[path].get?.parameters).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              name: 'userId',
              in: 'path',
              required: true,
            }),
          ]),
        );
      }
      expect(document.paths).not.toHaveProperty('/api/users/{id}/schedule');
      expect(document.paths).not.toHaveProperty(
        '/api/users/{id}/schedule-assignments',
      );
      expect(
        document.components?.schemas?.UserScheduleResponseDto,
      ).toMatchObject({
        properties: { assignment: { nullable: true } },
      });
      expect(assign?.responses['403']).toMatchObject({
        content: {
          'application/json': {
            schema: {
              properties: {
                data: {
                  properties: {
                    errors: {
                      type: 'object',
                      additionalProperties: {
                        properties: { messages: { type: 'array' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });
      expect(document.paths['/api/team'].post?.responses['400']).toMatchObject({
        content: {
          'application/json': {
            schema: {
              properties: {
                data: { properties: { errors: { type: 'object' } } },
              },
            },
          },
        },
      });
      const weeklySchema = document.components?.schemas?.WeeklyScheduleDto;
      expect(weeklySchema).toMatchObject({
        required: expect.arrayContaining([
          'MONDAY',
          'TUESDAY',
          'WEDNESDAY',
          'THURSDAY',
          'FRIDAY',
          'SATURDAY',
          'SUNDAY',
        ]),
      });
      expect(weeklySchema).not.toHaveProperty('properties.1');
      const users = document.paths['/api/users'];
      expect(users.post?.requestBody).toMatchObject({
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/CreateUserDto' },
          },
        },
      });
      for (const operation of [
        users.post,
        document.paths['/api/users/{id}'].patch,
        document.paths['/api/organizations/{id}'].patch,
      ]) {
        expect(operation?.responses['409']).toMatchObject({
          content: {
            'application/json': {
              schema: {
                properties: {
                  message: {
                    enum: [
                      'already_exists',
                      'reference_conflict',
                      'concurrent_modification',
                    ],
                  },
                },
              },
            },
          },
        });
      }
      expect(
        document.paths['/api/organizations'].get?.responses['401'],
      ).toMatchObject({
        content: {
          'application/json': {
            schema: { properties: { message: { enum: ['unauthorized'] } } },
          },
        },
      });
      expect(users.get?.parameters).toEqual(
        expect.arrayContaining(
          ['page', 'limit', 'email', 'firstname', 'lastname'].map((name) =>
            expect.objectContaining({ name, in: 'query', required: false }),
          ),
        ),
      );
      expect(document.components?.schemas?.CreateUserDto).toMatchObject({
        required: expect.arrayContaining([
          'firstname',
          'lastname',
          'email',
          'password',
        ]),
        properties: {
          firstname: { maxLength: 255 },
          password: { writeOnly: true, minLength: 12, maxLength: 128 },
          teamId: { example: 'team-administration' },
        },
      });
      expect(document.components?.schemas?.CreateUserDto).not.toHaveProperty(
        'properties.name',
      );
      expect(document.components?.schemas?.UpdateUserDto).not.toHaveProperty(
        'properties.teamId',
      );
      expect(document.components?.schemas?.UserDetailsDto).toMatchObject({
        properties: { name: { readOnly: true }, phone: { nullable: true } },
      });
      const teams = document.paths['/api/team'];
      const team = document.paths['/api/team/{id}'];
      const availableUsers = document.paths['/api/team/available-users'].get;
      expect(availableUsers?.responses['200']).toMatchObject({
        content: {
          'application/json': {
            schema: {
              properties: {
                message: { enum: ['team_available_users_listed'] },
                data: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/UserSummaryDto' },
                },
              },
            },
          },
        },
      });
      for (const status of ['400', '401', '403', '404', '500']) {
        expect(availableUsers?.responses).toHaveProperty(status);
      }
      expect(availableUsers?.parameters).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'usage', required: true }),
          expect.objectContaining({ name: 'teamId', required: false }),
        ]),
      );
      expect(document.paths).not.toHaveProperty(
        '/api/team/{id}/available-users',
      );
      expect(document.components?.schemas?.UserSummaryDto).toMatchObject({
        properties: { id: {}, firstname: {}, lastname: {} },
      });
      const organizations = document.paths['/api/organizations'];
      const organization = document.paths['/api/organizations/{id}'];
      for (const operation of [
        teams.get,
        teams.post,
        team.get,
        team.patch,
        team.delete,
        organizations.get,
        organization.get,
      ]) {
        expect(operation?.responses['500']).toMatchObject({
          content: {
            'application/json': {
              schema: {
                properties: {
                  success: { enum: [false] },
                  message: { enum: ['internal_server_error'] },
                },
              },
            },
          },
        });
      }
      expect(teams.post?.responses['201']).toMatchObject({
        content: {
          'application/json': {
            schema: {
              properties: {
                message: { enum: ['team_created'] },
                data: { $ref: '#/components/schemas/TeamWithRelationsDto' },
              },
            },
          },
        },
      });
      for (const status of ['401', '403']) {
        expect(teams.post?.responses).toHaveProperty(status);
      }
      expect(document.components?.schemas?.UserSummaryDto).not.toHaveProperty(
        'properties.image',
      );
      expect(teams.get?.parameters).toEqual(
        expect.arrayContaining(
          ['name', 'organizationId', 'managerId', 'memberId'].map((name) =>
            expect.objectContaining({ name, in: 'query', required: false }),
          ),
        ),
      );
      expect(teams.get?.responses).toHaveProperty('400');
      expect(team.get?.responses).toHaveProperty('404');
      expect(team.get?.responses['200']).toMatchObject({
        content: {
          'application/json': {
            schema: {
              properties: {
                data: {
                  $ref: '#/components/schemas/TeamWithRelationsDto',
                },
              },
            },
          },
        },
      });
      for (const operation of [teams.post, team.patch]) {
        expect(operation?.responses).toHaveProperty('400');
        expect(operation?.responses).toHaveProperty('409');
      }
      expect(organization.get?.responses['404']).toMatchObject({
        content: {
          'application/json': {
            schema: {
              properties: { message: { enum: ['not_found'] } },
            },
          },
        },
      });
      expect(organization.get?.responses['200']).toMatchObject({
        content: {
          'application/json': {
            schema: {
              properties: {
                data: {
                  $ref: '#/components/schemas/OrganizationDetailViewDto',
                },
              },
            },
          },
        },
      });
      expect(organizations.get?.responses['200']).toMatchObject({
        content: {
          'application/json': {
            schema: {
              properties: {
                data: { $ref: '#/components/schemas/OrganizationListDto' },
              },
            },
          },
        },
      });
      expect(document.paths['/api/health'].get?.responses['200']).toMatchObject(
        {
          content: {
            'application/json': {
              schema: {
                properties: {
                  message: { enum: ['health_check_successful'] },
                  data: { $ref: '#/components/schemas/HealthDto' },
                },
              },
            },
          },
        },
      );
      const schemas = document.components?.schemas;
      expect(schemas?.OrganizationDetailViewDto).toMatchObject({
        properties: {
          managerId: { nullable: true },
          createdAt: { format: 'date-time' },
          updatedAt: { format: 'date-time' },
          manager: {
            nullable: true,
            allOf: [{ $ref: '#/components/schemas/UserSummaryDto' }],
          },
          parent: {
            nullable: true,
            allOf: [{ $ref: '#/components/schemas/OrganizationSummaryDto' }],
          },
          parents: {
            items: { $ref: '#/components/schemas/OrganizationSummaryDto' },
          },
          children: {
            items: { $ref: '#/components/schemas/OrganizationSummaryDto' },
          },
          preview: { $ref: '#/components/schemas/OrganizationPreviewDto' },
          kpis: { $ref: '#/components/schemas/OrganizationListKpisDto' },
        },
      });
      expect(schemas?.OrganizationListDto).toMatchObject({
        properties: {
          items: {
            items: { $ref: '#/components/schemas/OrganizationListItemDto' },
          },
          meta: { $ref: '#/components/schemas/OrganizationListMetaDto' },
        },
      });
      expect(schemas?.OrganizationListMetaDto).toMatchObject({
        properties: {
          total: { type: 'number' },
          kpis: { $ref: '#/components/schemas/OrganizationListKpisDto' },
        },
      });
      expect(schemas?.OrganizationListKpisDto).toMatchObject({
        properties: {
          totalTeams: { type: 'integer' },
          totalDepartments: { type: 'integer' },
          totalEmployees: { type: 'integer' },
        },
      });
      expect(schemas?.OrganizationListItemDto).toMatchObject({
        properties: {
          manager: {
            nullable: true,
            allOf: [{ $ref: '#/components/schemas/UserSummaryDto' }],
          },
          parent: {
            nullable: true,
            allOf: [{ $ref: '#/components/schemas/OrganizationSummaryDto' }],
          },
          children: {
            items: { $ref: '#/components/schemas/OrganizationSummaryDto' },
          },
          preview: { $ref: '#/components/schemas/OrganizationPreviewDto' },
        },
      });
      expect(schemas?.OrganizationPreviewDto).toMatchObject({
        properties: {
          total: {
            type: 'integer',
            minimum: 0,
          },
          teams: {
            maxItems: 5,
            items: { $ref: '#/components/schemas/OrganizationTeamPreviewDto' },
          },
        },
      });
      expect(schemas?.OrganizationSummaryDto).toMatchObject({
        properties: {
          id: {},
          name: {},
          type: {},
          parentId: { nullable: true },
        },
      });
      for (const field of ['managerId', 'createdAt', 'updatedAt']) {
        expect(schemas?.OrganizationSummaryDto).not.toHaveProperty(
          `properties.${field}`,
        );
        expect(schemas?.OrganizationDetailsDto).toHaveProperty(
          `properties.${field}`,
        );
      }
      expect(schemas?.OrganizationDetailsDto).toMatchObject({
        properties: {
          id: {},
          name: {},
          type: {},
          parentId: { nullable: true },
        },
      });
      expect(schemas?.UserSummaryDto).not.toHaveProperty('properties.email');
      expect(schemas?.TeamWithRelationsDto).toMatchObject({
        properties: {
          organization: { $ref: '#/components/schemas/OrganizationSummaryDto' },
          members: { items: { $ref: '#/components/schemas/UserSummaryDto' } },
        },
      });
    } finally {
      await app.close();
    }
  });
});
