import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, type WritableSignal } from '@angular/core';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { afterEach, vi } from 'vitest';
import { AuthStore } from '../../../core/auth/auth.store';
import type {
  AuthUser,
  LensOption,
  OpticianOption,
  OrderOptions,
} from '../../../shared/types';
import { OrdersService } from '../../../core/services/orders.service';
import { OrderConfiguratorComponent } from './order-configurator.component';

describe('OrderConfiguratorComponent', () => {
  let fixture: ComponentFixture<OrderConfiguratorComponent>;
  const routeState: { id: string | null } = { id: null };
  let authUser: WritableSignal<AuthUser>;
  let ordersService: {
    loadOptions: ReturnType<typeof vi.fn>;
    loadOrder: ReturnType<typeof vi.fn>;
    loadOrderEvents: ReturnType<typeof vi.fn>;
    loadOrderNotes: ReturnType<typeof vi.fn>;
    addOrderNote: ReturnType<typeof vi.fn>;
    createOrder: ReturnType<typeof vi.fn>;
    updateOrder: ReturnType<typeof vi.fn>;
    reviewOrder: ReturnType<typeof vi.fn>;
  };

  const optician: OpticianOption = {
    id: 'optician-1',
    accountCode: 'OPT-SFX-01',
    name: 'Optique El Medina',
    city: 'Sfax',
    tier: 'gold',
  };

  const lens: LensOption = {
    id: 'lens-1',
    sku: 'AERO-SV-160',
    name: 'AeroPro Single Vision Plus',
    designType: 'single_vision',
    refractiveIndex: '1.60',
    basePriceTnd: 100,
    leadTimeHours: 36,
  };

  beforeEach(async () => {
    vi.stubGlobal('ResizeObserver', class {
      observe(_target: Element): void {}
      unobserve(_target: Element): void {}
      disconnect(): void {}
    });
    routeState.id = null;
    authUser = signal<AuthUser>({
      id: 'agent-1',
      email: 'sarah.sales@optiflow.demo',
      full_name: 'Sarah Sales',
      role: 'sales_agent',
    });
    const options: OrderOptions = { opticians: [optician], lenses: [lens] };
    ordersService = {
      loadOptions: vi.fn().mockResolvedValue(options),
      loadOrder: vi.fn(),
      loadOrderEvents: vi.fn().mockResolvedValue([]),
      loadOrderNotes: vi.fn().mockResolvedValue([]),
      addOrderNote: vi.fn().mockResolvedValue({
        id: 'note-1',
        orderId: 'order-1',
        authorId: 'lead-1',
        authorName: 'Nadia Lead',
        note: 'À vérifier avant production.',
        createdAt: '2026-12-01T10:30:00.000Z',
      }),
      createOrder: vi.fn().mockResolvedValue({
        id: 'order-1',
        orderNumber: 'ORD-2026-1234',
        submitted: true,
      }),
      updateOrder: vi.fn().mockResolvedValue({
        id: 'order-1',
        orderNumber: 'ORD-2026-1234',
        submitted: true,
      }),
      reviewOrder: vi.fn().mockResolvedValue(undefined),
    };

    await TestBed.configureTestingModule({
      imports: [OrderConfiguratorComponent],
      providers: [
        {
          provide: AuthStore,
          useValue: {
            user: authUser,
          },
        },
        { provide: OrdersService, useValue: ordersService },
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => key === 'id' ? routeState.id : null,
              },
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderConfiguratorComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    await vi.waitFor(() => expect(fixture.componentInstance.isLoading()).toBe(false));
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads the optician choices and catalog data', () => {
    expect(fixture.nativeElement.textContent).toContain(optician.accountCode);
    fixture.componentInstance.form.controls.lensId.setValue(lens.id);
    expect(fixture.componentInstance.selectedLens?.name).toBe(lens.name);
  });

  it('does not advance until the required optician is selected', () => {
    fixture.nativeElement.querySelector('[data-testid="next-step"]').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('Client et monture');
    expect(fixture.nativeElement.textContent).toContain('Ce champ est requis.');
  });

  it('enforces the sales-agent discount limit', () => {
    const discount = fixture.componentInstance.form.controls.discountPct;
    discount.setValue(10);
    expect(discount.valid).toBe(true);

    discount.setValue(10.01);
    expect(discount.hasError('max')).toBe(true);
  });

  it('submits a validated order with role-limited discount and calculated total', async () => {
    fixture.componentInstance.form.patchValue({
      opticianId: optician.id,
      frameType: 'full_rim',
      prescription: {
        od: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
        os: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
      },
      lensId: lens.id,
      discountPct: 10,
    });
    fixture.detectChanges();

    for (let step = 0; step < 3; step++) {
      fixture.nativeElement.querySelector('[data-testid="next-step"]').click();
      fixture.detectChanges();
    }

    fixture.nativeElement.querySelector('[data-testid="submit-order"]').click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(ordersService.createOrder).toHaveBeenCalledWith(
      'agent-1',
      expect.objectContaining({
        opticianId: optician.id,
        lensId: lens.id,
        subtotalTnd: 100,
        totalTnd: 90,
      }),
      true,
    );
    expect(fixture.nativeElement.textContent).toContain('ORD-2026-1234');
  });

  it('loads a draft by route id and updates it when submitted', async () => {
    routeState.id = 'order-1';
    ordersService.loadOrder.mockResolvedValue({
      id: 'order-1',
      orderNumber: 'ORD-2026-1234',
      status: 'draft',
      createdAt: '2026-12-01T10:00:00.000Z',
      opticianId: optician.id,
      opticianName: optician.name,
      lensId: lens.id,
      lensName: lens.name,
      frameType: 'full_rim',
      prescription: {
        od: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
        os: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
      },
      coatings: [],
      discountPct: 0,
      subtotalTnd: 100,
      totalTnd: 100,
      labNotes: '',
      reviewNote: null,
    });
    fixture.componentInstance.ngOnInit();
    await fixture.whenStable();
    await vi.waitFor(() => expect(fixture.componentInstance.isLoading()).toBe(false));
    fixture.detectChanges();

    expect(ordersService.loadOrder).toHaveBeenCalledWith('order-1');
    expect(fixture.componentInstance.form.controls.opticianId.value).toBe(optician.id);
    expect(fixture.nativeElement.textContent).toContain('Modifier ORD-2026-1234');

    for (let step = 0; step < 3; step++) {
      fixture.nativeElement.querySelector('[data-testid="next-step"]').click();
      fixture.detectChanges();
    }

    fixture.nativeElement.querySelector('[data-testid="submit-order"]').click();
    await fixture.whenStable();

    expect(ordersService.updateOrder).toHaveBeenCalledWith(
      'order-1',
      expect.objectContaining({ opticianId: optician.id, totalTnd: 100 }),
      true,
    );
  });

  it('lets a Team Lead request changes with a required note', async () => {
    authUser.set({
      id: 'lead-1',
      email: 'nadia.lead@optiflow.demo',
      full_name: 'Nadia Lead',
      role: 'team_lead',
    });
    routeState.id = 'order-1';
    ordersService.loadOrder.mockResolvedValue({
      id: 'order-1',
      orderNumber: 'ORD-2026-1234',
      status: 'submitted',
      createdAt: '2026-12-01T10:00:00.000Z',
      opticianId: optician.id,
      opticianName: optician.name,
      lensId: lens.id,
      lensName: lens.name,
      frameType: 'full_rim',
      prescription: {
        od: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
        os: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
      },
      coatings: [],
      discountPct: 0,
      subtotalTnd: 100,
      totalTnd: 100,
      labNotes: '',
      reviewNote: null,
    });
    ordersService.loadOrderEvents.mockResolvedValue([{
      id: 'event-1',
      fromStatus: 'draft',
      toStatus: 'submitted',
      note: null,
      createdAt: '2026-12-01T10:30:00.000Z',
      actorName: 'Sarah Sales',
    }]);

    fixture.componentInstance.ngOnInit();
    await vi.waitFor(() => expect(fixture.componentInstance.isLoading()).toBe(false));
    fixture.detectChanges();

    expect(fixture.componentInstance.canEdit()).toBe(true);
    expect(fixture.nativeElement.querySelector('[data-testid="review-actions"]')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Sarah Sales');

    fixture.nativeElement.querySelector('[data-testid="request-changes"]').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Ajoutez un commentaire');
    expect(ordersService.reviewOrder).not.toHaveBeenCalled();

    const note = fixture.nativeElement.querySelector('#reviewNote') as HTMLTextAreaElement;
    note.value = 'Veuillez corriger la prescription OD.';
    note.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-testid="request-changes"]').click();
    await vi.waitFor(() => expect(ordersService.reviewOrder).toHaveBeenCalled());

    expect(ordersService.reviewOrder).toHaveBeenCalledWith(
      'order-1',
      'changes_requested',
      'Veuillez corriger la prescription OD.',
    );
    await vi.waitFor(() => expect(fixture.componentInstance.isReviewing()).toBe(false));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-testid="approve-order"]').click();
    await vi.waitFor(() => expect(ordersService.reviewOrder).toHaveBeenCalledTimes(2));
    expect(ordersService.reviewOrder).toHaveBeenLastCalledWith('order-1', 'approved', '');
  });

  it('does not expose review actions to Sales Agents', async () => {
    routeState.id = 'order-1';
    ordersService.loadOrder.mockResolvedValue({
      id: 'order-1',
      orderNumber: 'ORD-2026-1234',
      status: 'submitted',
      createdAt: '2026-12-01T10:00:00.000Z',
      opticianId: optician.id,
      opticianName: optician.name,
      lensId: lens.id,
      lensName: lens.name,
      frameType: 'full_rim',
      prescription: {
        od: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
        os: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
      },
      coatings: [],
      discountPct: 0,
      subtotalTnd: 100,
      totalTnd: 100,
      labNotes: '',
      reviewNote: null,
    });

    fixture.componentInstance.ngOnInit();
    await vi.waitFor(() => expect(fixture.componentInstance.isLoading()).toBe(false));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="review-actions"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="add-order-note"]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('n’est pas modifiable');
  });

  it('shows the requester and date for a change-request note', async () => {
    routeState.id = 'order-1';
    ordersService.loadOrder.mockResolvedValue({
      id: 'order-1',
      orderNumber: 'ORD-2026-1234',
      status: 'changes_requested',
      createdAt: '2026-12-01T10:00:00.000Z',
      opticianId: optician.id,
      opticianName: optician.name,
      lensId: lens.id,
      lensName: lens.name,
      frameType: 'full_rim',
      prescription: {
        od: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
        os: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
      },
      coatings: [],
      discountPct: 0,
      subtotalTnd: 100,
      totalTnd: 100,
      labNotes: '',
      reviewNote: 'Veuillez corriger la prescription OD.',
    });
    ordersService.loadOrderEvents.mockResolvedValue([{
      id: 'event-1',
      fromStatus: 'submitted',
      toStatus: 'changes_requested',
      note: 'Veuillez corriger la prescription OD.',
      createdAt: '2026-12-01T11:30:00.000Z',
      actorName: 'Nadia Lead',
    }]);
    ordersService.loadOrderNotes.mockResolvedValue([{
      id: 'note-1',
      orderId: 'order-1',
      authorId: 'lead-1',
      authorName: 'Nadia Lead',
      note: 'Veuillez corriger la prescription OD.',
      createdAt: '2026-12-01T11:30:00.000Z',
    }]);

    fixture.componentInstance.ngOnInit();
    await vi.waitFor(() => expect(fixture.componentInstance.isLoading()).toBe(false));
    fixture.detectChanges();

    const reviewNoteMeta = fixture.nativeElement.querySelector('[data-testid="review-note-meta"]') as HTMLElement;
    expect(reviewNoteMeta.textContent).toContain('Nadia Lead');
    expect(reviewNoteMeta.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-01T11:30:00.000Z');
    expect(fixture.nativeElement.querySelector('[data-testid="review-request-note-text"]')).toBeNull();
    const noteInHistory = fixture.nativeElement.querySelector('[data-testid="internal-order-note-text"]') as HTMLElement;
    expect(noteInHistory.textContent)
      .toContain('Veuillez corriger la prescription OD.');
  });

  it('lets Team Leads append and view internal order notes', async () => {
    authUser.set({
      id: 'lead-1',
      email: 'nadia.lead@optiflow.demo',
      full_name: 'Nadia Lead',
      role: 'team_lead',
    });
    routeState.id = 'order-1';
    ordersService.loadOrder.mockResolvedValue({
      id: 'order-1',
      orderNumber: 'ORD-2026-1234',
      status: 'submitted',
      createdAt: '2026-12-01T10:00:00.000Z',
      opticianId: optician.id,
      opticianName: optician.name,
      lensId: lens.id,
      lensName: lens.name,
      frameType: 'full_rim',
      prescription: {
        od: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
        os: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
      },
      coatings: [],
      discountPct: 0,
      subtotalTnd: 100,
      totalTnd: 100,
      labNotes: '',
      reviewNote: null,
    });
    ordersService.loadOrderNotes.mockResolvedValue([{
      id: 'note-old',
      orderId: 'order-1',
      authorId: 'lead-2',
      authorName: 'Karim Lead',
      note: 'Vérifier la disponibilité des verres.',
      createdAt: '2026-12-01T09:00:00.000Z',
    }]);

    fixture.componentInstance.ngOnInit();
    await vi.waitFor(() => expect(fixture.componentInstance.isLoading()).toBe(false));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Karim Lead');
    expect(fixture.nativeElement.textContent).toContain('Vérifier la disponibilité des verres.');
    expect((fixture.nativeElement.querySelector('li time') as HTMLTimeElement).dateTime)
      .toBe('2026-12-01T09:00:00.000Z');

    const noteInput = fixture.nativeElement.querySelector('#newOrderNote') as HTMLTextAreaElement;
    noteInput.value = 'À vérifier avant production.';
    noteInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-testid="add-order-note"]').click();

    await vi.waitFor(() => expect(ordersService.addOrderNote).toHaveBeenCalledWith(
      'order-1',
      'À vérifier avant production.',
    ));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Nadia Lead');
    expect(fixture.nativeElement.textContent).toContain('À vérifier avant production.');
    expect((fixture.nativeElement.querySelector('#newOrderNote') as HTMLTextAreaElement).value).toBe('');
  });
});
