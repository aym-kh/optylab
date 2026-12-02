import { AbstractControl, ValidatorFn } from '@angular/forms';
import { USER_ROLES } from '../shared/const';
import type {
    ErrorDetails,
    FrameType,
    LensDesignType,
    LensOption,
    OpticianOption,
    OpticianTier,
    OrderDetails,
    OrderEvent,
    OrderNote,
    OrderStatus,
    OrderSummary,
    PrescriptionEye,
    PrescriptionEyeFormValue,
    RefractiveIndex,
    UserRole,
} from '../shared/types';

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

export function parseOrderSummaries(data: unknown): OrderSummary[] {
    if (!Array.isArray(data)) {
        throw new Error('La réponse des commandes est invalide.');
    }

    return data.map((row: unknown) => {
        const total = isRecord(row) ? row['total_tnd'] : null;
        const totalTnd = typeof total === 'number'
            ? total
            : typeof total === 'string' && total.trim() !== ''
                ? Number(total)
                : Number.NaN;
        const createdBy = isRecord(row) ? row['created_by'] : undefined;

        if (
            !isRecord(row)
            || typeof row['id'] !== 'string'
            || typeof row['order_number'] !== 'string'
            || typeof createdBy !== 'string'
            || !isOrderStatus(row['status'])
            || !Number.isFinite(totalTnd)
            || totalTnd < 0
            || typeof row['created_at'] !== 'string'
            || !Number.isFinite(Date.parse(row['created_at']))
        ) {
            throw new Error('Une commande retournée par la base de données est invalide.');
        }

        return {
            id: row['id'],
            orderNumber: row['order_number'],
            status: row['status'],
            totalTnd,
            createdAt: row['created_at'],
            createdBy,
            createdByName: relatedFullName(row['created_by_profile']),
            opticianName: relatedName(row['opticians']) ?? 'Opticien indisponible',
            lensName: relatedName(row['lens_catalog']) ?? 'Verre archivé ou indisponible',
        };
    });
}

export function parseOrderDetails(data: unknown): OrderDetails {
      if (!isRecord(data)) {
          throw new Error('La réponse de la commande est invalide.');
      }

      const discountPct = parseDatabaseNumber(data['discount_pct']);
      const subtotalTnd = parseDatabaseNumber(data['subtotal_tnd']);
      const totalTnd = parseDatabaseNumber(data['total_tnd']);
      const prescription = parsePrescription(data['prescription']);

      if (
          typeof data['id'] !== 'string'
          || typeof data['order_number'] !== 'string'
          || !isOrderStatus(data['status'])
          || typeof data['created_at'] !== 'string'
          || !Number.isFinite(Date.parse(data['created_at']))
          || typeof data['optician_id'] !== 'string'
          || typeof data['lens_id'] !== 'string'
          || !isFrameType(data['frame_type'])
          || !Array.isArray(data['coatings'])
          || !data['coatings'].every((coating: unknown) => typeof coating === 'string')
          || discountPct === null
          || subtotalTnd === null
          || totalTnd === null
          || (data['lab_notes'] !== null && typeof data['lab_notes'] !== 'string')
          || (data['review_note'] !== null && typeof data['review_note'] !== 'string')
          || !prescription
      ) {
          throw new Error('Une commande retournée par la base de données est invalide.');
      }

      return {
          id: data['id'],
          orderNumber: data['order_number'],
          status: data['status'],
          createdAt: data['created_at'],
          opticianId: data['optician_id'],
          opticianName: relatedName(data['opticians']) ?? 'Opticien indisponible',
          lensId: data['lens_id'],
          lensName: relatedName(data['lens_catalog']) ?? 'Verre archivé ou indisponible',
          frameType: data['frame_type'],
          prescription,
          coatings: data['coatings'],
          discountPct,
          subtotalTnd,
          totalTnd,
          labNotes: typeof data['lab_notes'] === 'string' ? data['lab_notes'] : '',
          reviewNote: typeof data['review_note'] === 'string' ? data['review_note'] : null,
      };
}

export function parseOrderEvents(data: unknown): OrderEvent[] {
    if (!Array.isArray(data)) {
        throw new Error('La réponse de l’historique de commande est invalide.');
    }

    return data.map((row: unknown) => {
        const fromStatus = isRecord(row) ? row['from_status'] : undefined;
        if (
            !isRecord(row)
            || typeof row['id'] !== 'string'
            || !isNullableOrderStatus(fromStatus)
            || !isOrderStatus(row['to_status'])
            || (row['note'] !== null && typeof row['note'] !== 'string')
            || typeof row['created_at'] !== 'string'
            || !Number.isFinite(Date.parse(row['created_at']))
        ) {
            throw new Error('Un événement de l’historique retourné par la base de données est invalide.');
        }

        return {
            id: row['id'],
            fromStatus,
            toStatus: row['to_status'],
            note: typeof row['note'] === 'string' ? row['note'] : null,
            createdAt: row['created_at'],
            actorName: relatedFullName(row['profiles']),
        };
    });
}

export function parseOrderNotes(data: unknown): OrderNote[] {
    if (!Array.isArray(data)) {
        throw new Error('La réponse des notes de commande est invalide.');
    }

    return data.map((row: unknown) => {
        const authorIdValue = isRecord(row) ? row['author_id'] : undefined;
        const authorId = typeof authorIdValue === 'string' ? authorIdValue : null;
        if (
            !isRecord(row)
            || typeof row['id'] !== 'string'
            || typeof row['order_id'] !== 'string'
            || (authorIdValue !== null && typeof authorIdValue !== 'string')
            || typeof row['author_name'] !== 'string'
            || typeof row['note'] !== 'string'
            || row['note'].trim() === ''
            || typeof row['created_at'] !== 'string'
            || !Number.isFinite(Date.parse(row['created_at']))
        ) {
            throw new Error('Une note retournée par la base de données est invalide.');
        }

        return {
            id: row['id'],
            orderId: row['order_id'],
            authorId,
            authorName: row['author_name'],
            note: row['note'],
            createdAt: row['created_at'],
        };
    });
}

export function parseOpticians(data: unknown): OpticianOption[] {
    if (!Array.isArray(data)) {
        throw new Error('La réponse des opticiens est invalide.');
    }

    return data.map((row: unknown) => {
        if (
            !isRecord(row)
            || typeof row['id'] !== 'string'
            || typeof row['account_code'] !== 'string'
            || typeof row['name'] !== 'string'
            || typeof row['city'] !== 'string'
            || !isOpticianTier(row['tier'])
        ) {
            throw new Error('Une entrée du répertoire opticien est invalide.');
        }

        return {
            id: row['id'],
            accountCode: row['account_code'],
            name: row['name'],
            city: row['city'],
            tier: row['tier'],
        };
    });
}

export function parseLenses(data: unknown): LensOption[] {
    if (!Array.isArray(data)) {
        throw new Error('La réponse du catalogue de verres est invalide.');
    }

    return data.map((row: unknown) => {
        const basePrice = isRecord(row) ? row['base_price_tnd'] : null;
        const basePriceTnd = typeof basePrice === 'number'
            ? basePrice
            : typeof basePrice === 'string' && basePrice.trim() !== ''
                ? Number(basePrice)
                : Number.NaN;

        if (
            !isRecord(row)
            || typeof row['id'] !== 'string'
            || typeof row['sku'] !== 'string'
            || typeof row['name'] !== 'string'
            || !isLensDesignType(row['design_type'])
            || !isRefractiveIndex(row['refractive_index'])
            || !Number.isFinite(basePriceTnd)
            || basePriceTnd < 0
            || typeof row['lead_time_hours'] !== 'number'
            || !Number.isInteger(row['lead_time_hours'])
            || row['lead_time_hours'] <= 0
        ) {
            throw new Error('Une entrée du catalogue de verres est invalide.');
        }

        return {
            id: row['id'],
            sku: row['sku'],
            name: row['name'],
            designType: row['design_type'],
            refractiveIndex: row['refractive_index'],
            basePriceTnd,
            leadTimeHours: row['lead_time_hours'],
        };
    });
}

export const quarterStepValidator: ValidatorFn = (control) => {
    const value = control.value;
    return typeof value === 'number' && Math.abs(value * 4 - Math.round(value * 4)) > 1e-8
        ? { quarterStep: true }
        : null;
};

export const integerValidator: ValidatorFn = (control) => {
    const value = control.value;
    return typeof value === 'number' && !Number.isInteger(value) ? { integer: true } : null;
};

export const hundredthStepValidator: ValidatorFn = (control) => {
    const value = control.value;
    return typeof value === 'number' && Math.abs(value * 100 - Math.round(value * 100)) > 1e-8
        ? { hundredthStep: true }
        : null;
};

export function toPrescriptionEye(values: PrescriptionEyeFormValue): PrescriptionEye {
    return {
        sph: requiredNumber(values.sph),
        cyl: requiredNumber(values.cyl),
        axis: requiredNumber(values.axis),
        add: requiredNumber(values.add),
        pd: requiredNumber(values.pd),
    };
}

export function roundTnd(value: number): number {
    return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function orderErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Une erreur inattendue est survenue. Réessayez.';
}

export function shouldShowControlError(control: AbstractControl): boolean {
    return control.touched && control.invalid;
}

export function controlErrorMessage(control: AbstractControl): string {
    if (control.hasError('required')) {
        return 'Ce champ est requis.';
    }
    if (control.hasError('min') || control.hasError('max')) {
        return 'La valeur est hors de la plage autorisée.';
    }
    if (control.hasError('integer')) {
        return 'Utilisez un nombre entier.';
    }
    if (control.hasError('quarterStep')) {
        return 'Utilisez des pas de 0,25.';
    }
    if (control.hasError('hundredthStep')) {
        return 'Utilisez au maximum deux décimales.';
    }
    if (control.hasError('maxlength')) {
        return 'La note ne peut pas dépasser 1 000 caractères.';
    }
    return 'Vérifiez cette valeur.';
}

export function formatTnd(value: number): string {
    return new Intl.NumberFormat('fr-TN', {
        style: 'currency',
        currency: 'TND',
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
    }).format(value);
}

export function lensDesignLabel(design: LensDesignType): string {
    const labels: Record<LensDesignType, string> = {
        single_vision: 'Unifocal',
        progressive: 'Progressif',
        bifocal: 'Bifocal',
        myopia_control: 'Contrôle de la myopie',
    };
    return labels[design];
}

export function frameTypeLabel(frameType: FrameType): string {
    const labels: Record<FrameType, string> = {
        full_rim: 'Cerclée',
        semi_rimless: 'Demi-cerclée',
        rimless: 'Percée',
    };
    return labels[frameType];
}

export function orderStatusLabel(status: OrderStatus): string {
    const labels: Record<OrderStatus, string> = {
        draft: 'Brouillon',
        submitted: 'En révision',
        changes_requested: 'Modifications demandées',
        approved: 'Approuvée',
        in_production: 'En production',
        dispatched: 'Expédiée',
    };
    return labels[status];
}

const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
    draft: ['submitted'],
    submitted: ['approved', 'changes_requested'],
    changes_requested: ['submitted'],
    approved: ['in_production'],
    in_production: ['dispatched'],
    dispatched: [],
};

export function availableOrderTransitions(status: OrderStatus, role: UserRole): OrderStatus[] {
    if (role === 'sales_agent') {
        return status === 'draft' || status === 'changes_requested' ? ['submitted'] : [];
    }

    return [...ORDER_STATUS_TRANSITIONS[status]];
}

export function isAllowedOrderTransition(from: OrderStatus, to: OrderStatus): boolean {
    return ORDER_STATUS_TRANSITIONS[from].includes(to);
}

export function formatOrderDate(value: string): string {
    return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(value));
}

export function formatOrderEventDate(value: string): string {
    return new Intl.DateTimeFormat('fr-FR', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value));
}

function getErrorDetails(error: unknown): ErrorDetails {
    if (typeof error !== 'object' || error === null) {
        return { message: '' };
    }

    const message = 'message' in error && typeof error.message === 'string' ? error.message : '';
    const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined;

    return { code, message };
}

function relatedName(value: unknown): string | null {
    return relatedText(value, 'name');
}

function relatedFullName(value: unknown): string | null {
    return relatedText(value, 'full_name');
}

function relatedText(value: unknown, key: string): string | null {
    const relation = Array.isArray(value) ? value[0] : value;
    if (!isRecord(relation)) {
        return null;
    }

    const text = relation[key];
    return typeof text === 'string' ? text : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function isOpticianTier(value: unknown): value is OpticianTier {
    return value === 'standard' || value === 'silver' || value === 'gold';
}

function isLensDesignType(value: unknown): value is LensDesignType {
    return value === 'single_vision'
        || value === 'progressive'
        || value === 'bifocal'
        || value === 'myopia_control';
}

function isRefractiveIndex(value: unknown): value is RefractiveIndex {
    return value === '1.50' || value === '1.60' || value === '1.67' || value === '1.74';
}

function isOrderStatus(value: unknown): value is OrderStatus {
    return value === 'draft'
        || value === 'submitted'
        || value === 'changes_requested'
        || value === 'approved'
        || value === 'in_production'
        || value === 'dispatched';
}

function isNullableOrderStatus(value: unknown): value is OrderStatus | null {
    return value === null || isOrderStatus(value);
}

function isFrameType(value: unknown): value is FrameType {
    return value === 'full_rim' || value === 'semi_rimless' || value === 'rimless';
}

function parseDatabaseNumber(value: unknown): number | null {
    const parsed = typeof value === 'number'
        ? value
        : typeof value === 'string' && value.trim() !== ''
            ? Number(value)
            : Number.NaN;
    return Number.isFinite(parsed) ? parsed : null;
}

function parsePrescription(value: unknown): OrderDetails['prescription'] | null {
    if (!isRecord(value)) {
        return null;
    }

    const od = parsePrescriptionEye(value['od']);
    const os = parsePrescriptionEye(value['os']);
    return od && os ? { od, os } : null;
}

function parsePrescriptionEye(value: unknown): PrescriptionEye | null {
    if (!isRecord(value)) {
        return null;
    }

    const sph = parseDatabaseNumber(value['sph']);
    const cyl = parseDatabaseNumber(value['cyl']);
    const axis = parseDatabaseNumber(value['axis']);
    const add = parseDatabaseNumber(value['add']);
    const pd = parseDatabaseNumber(value['pd']);
    if (sph === null || cyl === null || axis === null || add === null || pd === null) {
        return null;
    }

    return { sph, cyl, axis, add, pd };
}

function requiredNumber(value: number | null): number {
    if (value === null || !Number.isFinite(value)) {
        throw new Error('Une valeur numérique de la prescription est manquante ou invalide.');
    }
    return value;
}