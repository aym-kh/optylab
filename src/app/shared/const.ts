import type { DemoAccountCredentials, UserRole } from './types';

export const USER_ROLES = ['sales_agent', 'team_lead'] as const satisfies readonly UserRole[];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
    sales_agent: 'Agent commercial',
    team_lead: 'Responsable d’équipe',
};

export const DEMO_ACCOUNTS: Record<UserRole, DemoAccountCredentials> = {
    sales_agent: {
        email: 'sarah.sales@optiflow.demo',
        password: 'DemoPass123!',
    },
    team_lead: {
        email: 'nadia.lead@optiflow.demo',
        password: 'DemoPass123!',
    },
};

export const SUPABASE_CONFIGURATION_MESSAGE =
    'Configurez l’URL du projet Supabase et sa clé Publishable dans les fichiers d’environnement Angular.';