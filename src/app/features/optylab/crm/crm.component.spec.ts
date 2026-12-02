import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, type WritableSignal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import type { AuthUser, OrderDetails, OrderEvent, OrderSummary } from '../../../shared/types';
import { AuthStore } from '../../../core/auth/auth.store';
import { OrdersService } from '../../../core/services/orders.service';
import { CrmComponent } from './crm.component';

describe('CrmComponent', () => {
  let fixture: ComponentFixture<CrmComponent>;
  let ordersService: {
    loadOrders: ReturnType<typeof vi.fn>;
    loadOrder: ReturnType<typeof vi.fn>;
    loadOrderEvents: ReturnType<typeof vi.fn>;
    transitionOrder: ReturnType<typeof vi.fn>;
  };
  let authUser: WritableSignal<AuthUser>;

  const orders: OrderSummary[] = [
    {
      id: 'order-1',
      orderNumber: 'ORD-2026-1001',
      status: 'draft',
      totalTnd: 100,
      createdAt: '2026-12-01T10:00:00.000Z',
      createdBy: 'agent-1',
      createdByName: 'Sarah Sales',
      opticianName: 'Optique El Medina',
      lensName: 'AeroPro Single Vision',
    },
    {
      id: 'order-2',
      orderNumber: 'ORD-2026-1002',
      status: 'submitted',
      totalTnd: 200,
      createdAt: '2026-12-01T11:00:00.000Z',
      createdBy: 'agent-2',
      createdByName: 'Karim Sales',
      opticianName: 'Vision du Sud',
      lensName: 'Rodenstock FreeForm',
    },
    {
      id: 'order-3',
      orderNumber: 'ORD-2026-1003',
      status: 'changes_requested',
      totalTnd: 300,
      createdAt: '2026-12-01T12:00:00.000Z',
      createdBy: 'agent-1',
      createdByName: 'Sarah Sales',
      opticianName: 'Optique El Medina',
      lensName: 'AeroPro Single Vision',
    },
    {
      id: 'order-4',
      orderNumber: 'ORD-2026-1004',
      status: 'approved',
      totalTnd: 400,
      createdAt: '2026-12-01T13:00:00.000Z',
      createdBy: 'agent-2',
      createdByName: 'Karim Sales',
      opticianName: 'Vision du Sud',
      lensName: 'Rodenstock FreeForm',
    },
    {
      id: 'order-5',
      orderNumber: 'ORD-2026-1005',
      status: 'in_production',
      totalTnd: 500,
      createdAt: '2026-12-01T14:00:00.000Z',
      createdBy: 'agent-1',
      createdByName: 'Sarah Sales',
      opticianName: 'Optique El Medina',
      lensName: 'AeroPro Single Vision',
    },
    {
      id: 'order-6',
      orderNumber: 'ORD-2026-1006',
      status: 'dispatched',
      totalTnd: 600,
      createdAt: '2026-12-01T15:00:00.000Z',
      createdBy: 'agent-2',
      createdByName: 'Karim Sales',
      opticianName: 'Vision du Sud',
      lensName: 'Rodenstock FreeForm',
    },
  ];

  const orderDetails: OrderDetails = {
    id: 'order-2',
    orderNumber: 'ORD-2026-1002',
    status: 'submitted',
    createdAt: '2026-12-01T11:00:00.000Z',
    opticianId: 'optician-2',
    opticianName: 'Vision du Sud',
    lensId: 'lens-2',
    lensName: 'Rodenstock FreeForm',
    frameType: 'full_rim',
    prescription: {
      od: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
      os: { sph: -1.25, cyl: -0.25, axis: 85, add: 0, pd: 30 },
    },
    coatings: ['anti_reflective'],
    discountPct: 0,
    subtotalTnd: 200,
    totalTnd: 200,
    labNotes: 'À vérifier avant fabrication.',
    reviewNote: null,
  };

  const events: OrderEvent[] = [{
    id: 'event-1',
    fromStatus: 'draft',
    toStatus: 'submitted',
    note: null,
    createdAt: '2026-12-01T11:00:00.000Z',
    actorName: 'Karim Sales',
  }];

  beforeEach(async () => {
    ordersService = {
      loadOrders: vi.fn().mockResolvedValue(orders),
      loadOrder: vi.fn().mockResolvedValue(orderDetails),
      loadOrderEvents: vi.fn().mockResolvedValue(events),
      transitionOrder: vi.fn().mockResolvedValue(undefined),
    };
    authUser = signal<AuthUser>({
      id: 'lead-1',
      email: 'nadia.lead@optiflow.demo',
      full_name: 'Nadia Lead',
      role: 'team_lead',
    });

    await TestBed.configureTestingModule({
      imports: [CrmComponent],
      providers: [
        {
          provide: AuthStore,
          useValue: {
            user: authUser,
          },
        },
        { provide: OrdersService, useValue: ordersService },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CrmComponent);
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.componentInstance.isLoading()).toBe(false));
    fixture.detectChanges();
  });

  it('renders all six status columns and calculates active pipeline KPIs', () => {
    expect(fixture.nativeElement.querySelectorAll('[data-testid="crm-column"]')).toHaveLength(6);
    expect(fixture.componentInstance.metrics()).toEqual({
      activeOrders: 5,
      pendingReview: 1,
      inProduction: 1,
      pipelineValue: 1500,
    });
  });

  it('filters visible cards by status and agent', () => {
    const statusFilter = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    statusFilter.value = 'submitted';
    statusFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const agentFilter = fixture.nativeElement.querySelectorAll('select')[1] as HTMLSelectElement;
    agentFilter.value = 'agent-2';
    agentFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(fixture.componentInstance.filteredOrders().map(({ id }) => id)).toEqual(['order-2']);
    expect(fixture.nativeElement.querySelector('[data-status="submitted"] h3')?.textContent)
      .toContain('ORD-2026-1002');
  });

  it('opens the order drawer with history and the ERP payload', async () => {
    fixture.nativeElement.querySelector('[data-status="submitted"] [data-testid="crm-open-order"]').click();
    await vi.waitFor(() => expect(fixture.componentInstance.selectedOrder()?.id).toBe('order-2'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')?.textContent).toContain('Vision du Sud');
    fixture.nativeElement.querySelector('#crm-tab-lab-ticket').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')?.textContent).toContain('À vérifier avant fabrication.');

    fixture.nativeElement.querySelector('#crm-tab-history').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="tabpanel"]')?.textContent).toContain('Karim Sales');

    fixture.nativeElement.querySelector('#crm-tab-erp').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="tabpanel"]')?.textContent).toContain('"orderNumber": "ORD-2026-1002"');
  });

  it('requires a review note and sends a valid Team Lead transition', async () => {
    fixture.nativeElement.querySelector('[data-status="submitted"] [data-testid="crm-open-order"]').click();
    await vi.waitFor(() => expect(fixture.componentInstance.selectedOrder()?.id).toBe('order-2'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-next-status="changes_requested"]').click();
    fixture.detectChanges();
    expect(ordersService.transitionOrder).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Ajoutez un commentaire');

    const note = fixture.nativeElement.querySelector('#crmReviewNote') as HTMLTextAreaElement;
    note.value = 'Veuillez corriger la prescription.';
    note.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-next-status="changes_requested"]').click();
    await vi.waitFor(() => expect(ordersService.transitionOrder).toHaveBeenCalledWith(
      'order-2',
      'submitted',
      'changes_requested',
      'Veuillez corriger la prescription.',
    ));
  });

  it('does not expose Team Lead transitions to Sales Agents', async () => {
    authUser.set({
      id: 'agent-2',
      email: 'karim.sales@optiflow.demo',
      full_name: 'Karim Sales',
      role: 'sales_agent',
    });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-status="submitted"] [data-testid="crm-open-order"]').click();
    await vi.waitFor(() => expect(fixture.componentInstance.selectedOrder()?.id).toBe('order-2'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('[data-testid="crm-transition"]')).toHaveLength(0);
    expect(fixture.nativeElement.textContent).toContain('Aucune action disponible');
  });
});
