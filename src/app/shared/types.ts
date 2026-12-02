import type { FormControl, FormGroup } from '@angular/forms';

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

export type OpticianTier = 'standard' | 'silver' | 'gold';
export type LensDesignType = 'single_vision' | 'progressive' | 'bifocal' | 'myopia_control';
export type FrameType = 'full_rim' | 'semi_rimless' | 'rimless';
export type RefractiveIndex = '1.50' | '1.60' | '1.67' | '1.74';
export type OrderStatus =
    | 'draft'
    | 'submitted'
    | 'changes_requested'
    | 'approved'
    | 'in_production'
    | 'dispatched';
export type OrderReviewDecision = 'approved' | 'changes_requested';

export interface OpticianOption {
    id: string;
    accountCode: string;
    name: string;
    city: string;
    tier: OpticianTier;
}

export interface LensOption {
    id: string;
    sku: string;
    name: string;
    designType: LensDesignType;
    refractiveIndex: RefractiveIndex;
    basePriceTnd: number;
    leadTimeHours: number;
}

export interface OrderOptions {
    opticians: OpticianOption[];
    lenses: LensOption[];
}

export interface PrescriptionEye {
    sph: number;
    cyl: number;
    axis: number;
    add: number;
    pd: number;
}

export interface PrescriptionEyeFormValue {
    sph: number | null;
    cyl: number | null;
    axis: number | null;
    add: number | null;
    pd: number | null;
}

export type EyePrescriptionForm = FormGroup<{
    sph: FormControl<number | null>;
    cyl: FormControl<number | null>;
    axis: FormControl<number | null>;
    add: FormControl<number | null>;
    pd: FormControl<number | null>;
}>;

export type OrderPrescriptionForm = FormGroup<{
    od: EyePrescriptionForm;
    os: EyePrescriptionForm;
}>;

export type OrderConfiguratorForm = FormGroup<{
    opticianId: FormControl<string>;
    frameType: FormControl<FrameType>;
    prescription: OrderPrescriptionForm;
    lensId: FormControl<string>;
    coatings: FormControl<string[]>;
    discountPct: FormControl<number>;
    labNotes: FormControl<string>;
}>;

export interface CreateOrderInput {
    opticianId: string;
    lensId: string;
    frameType: FrameType;
    prescription: {
        od: PrescriptionEye;
        os: PrescriptionEye;
    };
    coatings: string[];
    discountPct: number;
    subtotalTnd: number;
    totalTnd: number;
    labNotes: string;
}

export interface CreatedOrder {
    id: string;
    orderNumber: string;
    submitted: boolean;
}

export interface OrderSummary {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    totalTnd: number;
    createdAt: string;
    createdBy: string;
    createdByName: string | null;
    opticianName: string;
    lensName: string;
}

export interface OrderDetails {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    createdAt: string;
    opticianId: string;
    opticianName: string;
    lensId: string;
    lensName: string;
    frameType: FrameType;
    prescription: CreateOrderInput['prescription'];
    coatings: string[];
    discountPct: number;
    subtotalTnd: number;
    totalTnd: number;
    labNotes: string;
    reviewNote: string | null;
}

export interface OrderEvent {
    id: string;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    note: string | null;
    createdAt: string;
    actorName: string | null;
}

export interface OrderNote {
    id: string;
    orderId: string;
    authorId: string | null;
    authorName: string;
    note: string;
    createdAt: string;
}

export interface FrameTypeOption {
    value: FrameType;
    label: string;
}

export interface ErrorDetails {
    code?: string;
    message: string;
}

export interface DashboardNavigationItem {
    label: string;
    icon: string;
    routerLink: string | null;
    command: () => void;
    ownerOnly?: boolean;
    isLogout?: boolean;
}