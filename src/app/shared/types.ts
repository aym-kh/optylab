export type UserRole = 'sales_agent' | 'team_lead';

export interface AuthUser {
    id: string;
    email: string;
    full_name: string;
    role: UserRole;
}

export interface DemoAccountCredentials {
    email: string;
    password: string;
}