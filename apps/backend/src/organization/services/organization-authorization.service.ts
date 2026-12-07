import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuthService } from '../../auth/auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { Organization, Prisma } from '../../generated/prisma/client';
import { OrganizationHierarchyService } from './organization-hierarchy.service';

export function readableTeamsWhere(
  actor: string,
  organizationIds: string[] | null,
): Prisma.TeamWhereInput {
  if (organizationIds === null) return {};
  return {
    OR: [{ organizationId: { in: organizationIds } }, { managerId: actor }],
  };
}

@Injectable()
export class OrganizationAuthorizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly hierarchy: OrganizationHierarchyService,
  ) {}

  async getManagedOrganizationScope(
    actor: string,
    tx: Prisma.TransactionClient,
  ) {
    if (await this.auth.isAdmin(actor, tx)) return null;
    return this.hierarchy.getManagedOrganizationIds(actor, tx);
  }

  /**
   * Assert that the actor can manage the given organization, either by being an admin or by managing it directly or indirectly.
   *
   * @param organizationId
   * @param actor
   * @param tx
   * @private
   */
  private async assertCanManage(
    organizationId: string | null,
    actor: string,
    tx: Prisma.TransactionClient,
  ) {
    if (await this.auth.isAdmin(actor, tx)) return;
    if (await this.hierarchy.isManagedBy(organizationId, actor, tx)) return;
    throw new ForbiddenException();
  }

  /**
   * Assert that the actor can create an organization under the given parent.
   *
   * @param parentId
   * @param actor
   * @param tx
   */
  async assertCanCreate(
    parentId: string | null,
    actor: string,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    await this.assertCanManage(parentId, actor, tx);
  }

  /**
   * Assert that the actor can update the given organization, including changing its parent.
   *
   * @param organization
   * @param parentId
   * @param actor
   * @param tx
   */
  async assertCanUpdate(
    organization: Pick<Organization, 'id' | 'parentId'>,
    parentId: string | null | undefined,
    actor: string,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    await this.assertCanManage(organization.id, actor, tx);
    if (parentId !== undefined && parentId !== organization.parentId) {
      await this.assertCanManage(parentId, actor, tx);
    }
  }

  /**
   * Assert that the actor can delete the given organization.
   *
   * @param organization
   * @param actor
   * @param tx
   */
  async assertCanDelete(
    organization: Pick<Organization, 'id'>,
    actor: string,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    await this.assertCanManage(organization.id, actor, tx);
  }
}
