import { OrganizationType } from '../../src/generated/prisma/enums';
import type { Prisma } from '../../src/generated/prisma/client';
import { buildUser } from './factories';

export const demoCompanyId = 'demo-aster';
export const demoEmailDomain = 'aster.example.test';

export function buildDemoCompany(createdAt: Date) {
  const company = {
    id: demoCompanyId,
    name: 'Atelier Aster',
    type: OrganizationType.organization,
    createdAt,
  } satisfies Prisma.OrganizationCreateManyInput;

  const departments = [
    { id: 'demo-aster-product', name: 'Produit', managerId: 'demo-aster-lea' },
    {
      id: 'demo-aster-operations',
      name: 'Opérations',
      managerId: 'demo-aster-nora',
    },
    {
      id: 'demo-aster-people',
      name: 'Ressources humaines',
      managerId: 'demo-aster-maya',
    },
  ].map((department) => ({
    ...department,
    type: OrganizationType.department,
    parentId: company.id,
    createdAt,
  })) satisfies Prisma.OrganizationCreateManyInput[];

  const [product, operations, people] = departments;
  const teams = [
    {
      id: 'demo-aster-platform',
      name: 'Aster · Plateforme',
      organizationId: product.id,
      managerId: 'demo-aster-yannis',
    },
    {
      id: 'demo-aster-design',
      name: 'Aster · Design',
      organizationId: product.id,
      managerId: 'demo-aster-alice',
    },
    {
      id: 'demo-aster-support',
      name: 'Aster · Support',
      organizationId: operations.id,
      managerId: 'demo-aster-ines',
    },
    {
      id: 'demo-aster-logistics',
      name: 'Aster · Logistique',
      organizationId: operations.id,
      managerId: 'demo-aster-rayan',
    },
    {
      id: 'demo-aster-training',
      name: 'Aster · Formation',
      organizationId: people.id,
      managerId: null,
    },
  ].map((team) => ({
    ...team,
    createdAt,
  })) satisfies Prisma.TeamCreateManyInput[];

  const [platform, design, support, logistics] = teams;
  const users = [
    buildDemoUser(
      'admin',
      'Sacha',
      'Renard',
      'Responsable informatique',
      { organizationId: company.id },
      { isAdmin: true },
    ),
    buildDemoUser('lea', 'Léa', 'Garnier', 'Directrice produit', {
      organizationId: product.id,
    }),
    buildDemoUser('nora', 'Nora', 'Perrin', 'Directrice des opérations', {
      organizationId: operations.id,
    }),
    buildDemoUser('maya', 'Maya', 'Leroy', 'Responsable RH', {
      organizationId: people.id,
    }),
    buildDemoUser('yannis', 'Yannis', 'Dumas', 'Responsable plateforme', {
      organizationId: product.id,
    }),
    buildDemoUser('alice', 'Alice', 'Meunier', 'Responsable design', {
      organizationId: product.id,
    }),
    buildDemoUser('ines', 'Inès', 'Diallo', 'Responsable support', {
      organizationId: operations.id,
    }),
    buildDemoUser('rayan', 'Rayan', 'Caron', 'Responsable logistique', {
      organizationId: operations.id,
    }),
    buildDemoUser(
      'camille',
      'Camille',
      'Roux',
      'Développeuse backend',
      platform,
    ),
    buildDemoUser(
      'gabriel',
      'Gabriel',
      'Lopez',
      'Développeur frontend',
      platform,
    ),
    buildDemoUser('sarah', 'Sarah', 'Leclerc', 'Ingénieure qualité', platform),
    buildDemoUser(
      'noe',
      'Noé',
      'Marchand',
      'Ingénieur infrastructure',
      platform,
    ),
    buildDemoUser('emma', 'Emma', 'Boyer', 'Designer produit', design),
    buildDemoUser('mehdi', 'Mehdi', 'Dubois', 'UX researcher', design),
    buildDemoUser('jade', 'Jade', 'Petit', 'Designer interface', design),
    buildDemoUser('lina', 'Lina', 'Nguyen', 'Conseillère support', support),
    buildDemoUser('tom', 'Tom', 'Robert', 'Conseiller support', support),
    buildDemoUser('zoe', 'Zoé', 'Moreau', 'Chargée de clientèle', support),
    buildDemoUser(
      'hugo',
      'Hugo',
      'Bernard',
      'Coordinateur logistique',
      logistics,
    ),
    buildDemoUser('lou', 'Lou', 'Fontaine', 'Gestionnaire de stock', logistics),
    buildDemoUser('samir', 'Samir', 'Vidal', 'Chargé de formation', {
      organizationId: people.id,
    }),
    buildDemoUser(
      'lucie',
      'Lucie',
      'Girard',
      'Assistante RH',
      { organizationId: people.id },
      { mustChangePassword: true },
    ),
  ];

  return { company, departments, teams, users };

  function buildDemoUser(
    login: string,
    firstname: string,
    lastname: string,
    job: string,
    membership: { organizationId: string; id?: string },
    flags?: { isAdmin?: boolean; mustChangePassword?: boolean },
  ) {
    return buildUser({
      ...flags,
      id: `demo-aster-${login}`,
      email: `${login}@${demoEmailDomain}`,
      firstname,
      lastname,
      job,
      organizationId: membership.organizationId,
      teamId: membership.id,
      createdAt,
    });
  }
}
