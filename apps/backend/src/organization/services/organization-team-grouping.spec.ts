import { OrganizationHierarchyService } from './organization-hierarchy.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { Organization } from '../../generated/prisma/client';

type Node = Pick<Organization, 'id' | 'name' | 'type' | 'parentId'>;

describe('Team organization grouping', () => {
  const hierarchy = new OrganizationHierarchyService({} as PrismaService);

  async function resolve(nodes: Node[], ids: string[]) {
    const findMany = jest.fn(
      async ({ where }: { where: { id: { in: string[] } } }) =>
        nodes.filter((node) => where.id.in.includes(node.id)),
    );
    const client = { organization: { findMany } } as unknown as Parameters<
      OrganizationHierarchyService['getTeamGroupingOrganizations']
    >[1];
    return {
      groups: await hierarchy.getTeamGroupingOrganizations(ids, client),
      findMany,
    };
  }

  const company: Node = {
    id: 'company',
    name: 'Company',
    type: 'organization',
    parentId: null,
  };
  const department: Node = {
    id: 'it',
    name: 'IT',
    type: 'department',
    parentId: company.id,
  };
  const product: Node = {
    id: 'product',
    name: 'Product',
    type: 'organization',
    parentId: department.id,
  };
  const platform: Node = {
    id: 'platform',
    name: 'Platform',
    type: 'organization',
    parentId: product.id,
  };

  it('uses the direct department or the nearest ancestor across multiple levels', async () => {
    const inner: Node = {
      id: 'inner',
      name: 'Inner',
      type: 'department',
      parentId: department.id,
    };
    const child: Node = {
      id: 'child',
      name: 'Child',
      type: 'organization',
      parentId: inner.id,
    };
    const { groups } = await resolve(
      [company, department, product, platform, inner, child],
      [department.id, product.id, platform.id, child.id],
    );
    expect(groups.get(department.id)).toEqual(department);
    expect(groups.get(product.id)).toEqual(department);
    expect(groups.get(platform.id)).toEqual(department);
    expect(groups.get(child.id)).toEqual(inner);
  });

  it('falls back to the direct organization, even when it has non-department ancestors', async () => {
    const branch: Node = {
      id: 'branch',
      name: 'Branch',
      type: 'organization',
      parentId: company.id,
    };
    const { groups } = await resolve(
      [company, branch],
      [company.id, branch.id],
    );
    expect(groups.get(company.id)).toEqual(company);
    expect(groups.get(branch.id)).toEqual(branch);
  });

  it('shares ancestor lookups between teams and stops at the department', async () => {
    const { groups, findMany } = await resolve(
      [company, department, product, platform],
      [product.id, product.id, platform.id],
    );
    expect(groups.size).toBe(2);
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(findMany.mock.calls[0][0].where.id.in).toEqual([
      'product',
      'platform',
    ]);
    expect(findMany.mock.calls[1][0].where.id.in).toEqual([department.id]);
  });

  it('terminates on cycles or missing parents and keeps the original organization', async () => {
    const first: Node = {
      id: 'a',
      name: 'A',
      type: 'organization',
      parentId: 'b',
    };
    const second: Node = {
      id: 'b',
      name: 'B',
      type: 'organization',
      parentId: 'a',
    };
    const orphan: Node = {
      id: 'orphan',
      name: 'Orphan',
      type: 'organization',
      parentId: 'missing',
    };
    const { groups } = await resolve(
      [first, second, orphan],
      [first.id, orphan.id],
    );
    expect(groups.get(first.id)).toEqual(first);
    expect(groups.get(orphan.id)).toEqual(orphan);
  });

  it('does not query any organization for an empty list', async () => {
    const { groups, findMany } = await resolve([], []);
    expect(groups.size).toBe(0);
    expect(findMany).not.toHaveBeenCalled();
  });
});
