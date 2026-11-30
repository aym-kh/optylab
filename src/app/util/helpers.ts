import { USER_ROLES } from "../shared/const";
import { UserRole } from "../shared/types";

export function isUserRole(value: unknown): value is UserRole {
    return USER_ROLES.some((role) => role === value);
}

export function isUserRoleArray(value: unknown): value is UserRole[] {
    return Array.isArray(value) && value.length > 0 && value.every(isUserRole);
}


export function toErrorMessage(error: unknown): string {
    const details = getErrorDetails(error);
    const message = details.message.toLowerCase();

    if (details.code === 'invalid_credentials' || message.includes('invalid login credentials')) {
        return 'Adresse e-mail ou mot de passe incorrect.';
    }

    if (details.code === 'unexpected_failure' || message.includes('database error querying schema')) {
        return 'Le service d’authentification a rencontré une erreur. Réessayez dans quelques instants.';
    }

    if (message.includes('could not be cleared')) {
        return 'Ce compte ne possède pas de profil OptiFlow valide et sa session n’a pas pu être fermée. Contactez un administrateur.';
    }

    if (message.includes('no valid optiflow profile')) {
        return 'Ce compte ne possède pas de profil OptiFlow valide. Contactez un administrateur.';
    }

    return 'Une erreur inattendue est survenue lors de l’authentification. Réessayez plus tard.';
}

function getErrorDetails(error: unknown): { code?: string; message: string } {
    if (typeof error !== 'object' || error === null) {
        return { message: '' };
    }

    const message = 'message' in error && typeof error.message === 'string' ? error.message : '';
    const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined;

    return { code, message };
}