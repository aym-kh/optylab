import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { OrdersService } from './orders.service';
import { SupabaseService } from './supabase.service';

describe('OrdersService', () => {
  it('loads and maps visible order summaries', async () => {
    const order = vi.fn().mockResolvedValue({
      data: [{
        id: 'order-1',
        order_number: 'ORD-2026-1001',
        status: 'draft',
        total_tnd: '85.500',
        created_at: '2026-12-01T10:00:00.000Z',
        created_by: 'agent-1',
        created_by_profile: { full_name: 'Sarah Sales' },
        opticians: { name: 'Optique El Medina' },
        lens_catalog: { name: 'AeroPro Single Vision' },
      }],
      error: null,
    });
    const select = vi.fn().mockReturnValue({ order });
    const client = {
      from: vi.fn().mockReturnValue({ select }),
    };

    TestBed.configureTestingModule({
      providers: [
        OrdersService,
        { provide: SupabaseService, useValue: { client } },
      ],
    });

    const service = TestBed.inject(OrdersService);
    await expect(service.loadOrders()).resolves.toEqual([
      {
        id: 'order-1',
        orderNumber: 'ORD-2026-1001',
        status: 'draft',
        totalTnd: 85.5,
        createdAt: '2026-12-01T10:00:00.000Z',
        createdBy: 'agent-1',
        createdByName: 'Sarah Sales',
        opticianName: 'Optique El Medina',
        lensName: 'AeroPro Single Vision',
      },
    ]);
    expect(client.from).toHaveBeenCalledWith('orders');
    expect(select).toHaveBeenCalledWith(
      'id, order_number, status, total_tnd, created_at, created_by, created_by_profile:profiles!orders_created_by_fkey(full_name), opticians(name), lens_catalog(name)',
    );
  });

  it('loads order details for the edit screen', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: 'order-1',
        order_number: 'ORD-2026-1001',
        status: 'draft',
        created_at: '2026-12-01T10:00:00.000Z',
        optician_id: 'optician-1',
        lens_id: 'lens-1',
        frame_type: 'full_rim',
        prescription: {
          od: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
          os: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
        },
        coatings: ['anti_reflective'],
        discount_pct: '10.00',
        subtotal_tnd: '100.000',
        total_tnd: '90.000',
        lab_notes: 'Handle with care',
        review_note: null,
        opticians: { name: 'Optique El Medina' },
        lens_catalog: { name: 'AeroPro Single Vision' },
      },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    const client = {
      from: vi.fn().mockReturnValue({ select }),
    };

    TestBed.configureTestingModule({
      providers: [
        OrdersService,
        { provide: SupabaseService, useValue: { client } },
      ],
    });

    const service = TestBed.inject(OrdersService);
    await expect(service.loadOrder('order-1')).resolves.toEqual(
      expect.objectContaining({
        id: 'order-1',
        orderNumber: 'ORD-2026-1001',
        status: 'draft',
        opticianId: 'optician-1',
        lensId: 'lens-1',
        discountPct: 10,
        totalTnd: 90,
        labNotes: 'Handle with care',
      }),
    );
    expect(eq).toHaveBeenCalledWith('id', 'order-1');
  });

  it('loads the status history with actor names', async () => {
    const order = vi.fn().mockResolvedValue({
      data: [{
        id: 'event-1',
        from_status: 'submitted',
        to_status: 'changes_requested',
        note: 'Veuillez corriger la prescription OD.',
        created_at: '2026-12-01T11:00:00.000Z',
        profiles: { full_name: 'Nadia Lead' },
      }],
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ eq });
    const client = {
      from: vi.fn().mockReturnValue({ select }),
    };

    TestBed.configureTestingModule({
      providers: [
        OrdersService,
        { provide: SupabaseService, useValue: { client } },
      ],
    });

    const service = TestBed.inject(OrdersService);
    await expect(service.loadOrderEvents('order-1')).resolves.toEqual([
      {
        id: 'event-1',
        fromStatus: 'submitted',
        toStatus: 'changes_requested',
        note: 'Veuillez corriger la prescription OD.',
        createdAt: '2026-12-01T11:00:00.000Z',
        actorName: 'Nadia Lead',
      },
    ]);
    expect(client.from).toHaveBeenCalledWith('order_events');
    expect(eq).toHaveBeenCalledWith('order_id', 'order-1');
  });

  it('loads internal notes with their author and timestamp', async () => {
    const orderBy = vi.fn().mockResolvedValue({
      data: [{
        id: 'note-1',
        order_id: 'order-1',
        author_id: 'lead-1',
        author_name: 'Nadia Lead',
        note: 'À vérifier avant production.',
        created_at: '2026-12-01T10:30:00.000Z',
      }],
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ order: orderBy });
    const select = vi.fn().mockReturnValue({ eq });
    const client = {
      from: vi.fn().mockReturnValue({ select }),
    };

    TestBed.configureTestingModule({
      providers: [
        OrdersService,
        { provide: SupabaseService, useValue: { client } },
      ],
    });

    const service = TestBed.inject(OrdersService);
    await expect(service.loadOrderNotes('order-1')).resolves.toEqual([
      {
        id: 'note-1',
        orderId: 'order-1',
        authorId: 'lead-1',
        authorName: 'Nadia Lead',
        note: 'À vérifier avant production.',
        createdAt: '2026-12-01T10:30:00.000Z',
      },
    ]);
    expect(client.from).toHaveBeenCalledWith('order_notes');
    expect(eq).toHaveBeenCalledWith('order_id', 'order-1');
    expect(orderBy).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('adds an internal order note using trimmed text', async () => {
    const single = vi.fn().mockResolvedValue({
      data: {
        id: 'note-1',
        order_id: 'order-1',
        author_id: 'lead-1',
        author_name: 'Nadia Lead',
        note: 'À vérifier avant production.',
        created_at: '2026-12-01T10:30:00.000Z',
      },
      error: null,
    });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    const client = {
      from: vi.fn().mockReturnValue({ insert }),
    };

    TestBed.configureTestingModule({
      providers: [
        OrdersService,
        { provide: SupabaseService, useValue: { client } },
      ],
    });

    const service = TestBed.inject(OrdersService);
    await expect(service.addOrderNote('order-1', '  À vérifier avant production.  ')).resolves.toEqual({
      id: 'note-1',
      orderId: 'order-1',
      authorId: 'lead-1',
      authorName: 'Nadia Lead',
      note: 'À vérifier avant production.',
      createdAt: '2026-12-01T10:30:00.000Z',
    });
    expect(client.from).toHaveBeenCalledWith('order_notes');
    expect(insert).toHaveBeenCalledWith({
      order_id: 'order-1',
      note: 'À vérifier avant production.',
    });
  });

  it('creates a draft first, then submits it for review', async () => {
    const single = vi.fn().mockResolvedValue({
      data: { id: 'order-1', order_number: 'ORD-2026-ABCD1234' },
      error: null,
    });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({ eq });
    const client = {
      from: vi.fn().mockReturnValue({ insert, update }),
    };

    TestBed.configureTestingModule({
      providers: [
        OrdersService,
        { provide: SupabaseService, useValue: { client } },
      ],
    });

    const service = TestBed.inject(OrdersService);
    const result = await service.createOrder(
      'agent-1',
      {
        opticianId: 'optician-1',
        lensId: 'lens-1',
        frameType: 'full_rim',
        prescription: {
          od: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
          os: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
        },
        coatings: ['anti_reflective'],
        discountPct: 10,
        subtotalTnd: 100,
        totalTnd: 90,
        labNotes: '',
      },
      true,
    );

    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      created_by: 'agent-1',
      status: 'draft',
      discount_pct: 10,
      total_tnd: 90,
    }));
    expect(update).toHaveBeenCalledWith({ status: 'submitted' });
    expect(eq).toHaveBeenCalledWith('id', 'order-1');
    expect(result).toEqual({
      id: 'order-1',
      orderNumber: 'ORD-2026-ABCD1234',
      submitted: true,
    });
  });

  it('updates an existing order and changes its status when submitting', async () => {
    const single = vi.fn().mockResolvedValue({
      data: { id: 'order-1', order_number: 'ORD-2026-1001' },
      error: null,
    });
    const select = vi.fn().mockReturnValue({ single });
    const eq = vi.fn().mockReturnValue({ select });
    const update = vi.fn().mockReturnValue({ eq });
    const client = {
      from: vi.fn().mockReturnValue({ update }),
    };

    TestBed.configureTestingModule({
      providers: [
        OrdersService,
        { provide: SupabaseService, useValue: { client } },
      ],
    });

    const service = TestBed.inject(OrdersService);
    await expect(service.updateOrder(
      'order-1',
      {
        opticianId: 'optician-1',
        lensId: 'lens-1',
        frameType: 'full_rim',
        prescription: {
          od: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
          os: { sph: -1, cyl: -0.5, axis: 90, add: 0, pd: 31 },
        },
        coatings: ['anti_reflective'],
        discountPct: 10,
        subtotalTnd: 100,
        totalTnd: 90,
        labNotes: '',
      },
      true,
    )).resolves.toEqual({
      id: 'order-1',
      orderNumber: 'ORD-2026-1001',
      submitted: true,
    });

    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      optician_id: 'optician-1',
      status: 'submitted',
      discount_pct: 10,
      total_tnd: 90,
    }));
    expect(eq).toHaveBeenCalledWith('id', 'order-1');
  });

  it('stores a Team Lead decision and the required change-request note', async () => {
    const single = vi.fn().mockResolvedValue({
      data: { id: 'order-1' },
      error: null,
    });
    const select = vi.fn().mockReturnValue({ single });
    const eq = vi.fn().mockReturnValue({ select });
    const update = vi.fn().mockReturnValue({ eq });
    const client = {
      from: vi.fn().mockReturnValue({ update }),
    };

    TestBed.configureTestingModule({
      providers: [
        OrdersService,
        { provide: SupabaseService, useValue: { client } },
      ],
    });

    const service = TestBed.inject(OrdersService);
    await expect(service.reviewOrder(
      'order-1',
      'changes_requested',
      '  Veuillez corriger la prescription OD.  ',
    )).resolves.toBeUndefined();

    expect(update).toHaveBeenCalledWith({
      status: 'changes_requested',
      review_note: 'Veuillez corriger la prescription OD.',
    });
    expect(eq).toHaveBeenCalledWith('id', 'order-1');
  });

  it('updates order status only when the expected current status still matches', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { id: 'order-1' },
      error: null,
    });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eqStatus = vi.fn().mockReturnValue({ select });
    const eqId = vi.fn().mockReturnValue({ eq: eqStatus });
    const update = vi.fn().mockReturnValue({ eq: eqId });
    const client = {
      from: vi.fn().mockReturnValue({ update }),
    };

    TestBed.configureTestingModule({
      providers: [
        OrdersService,
        { provide: SupabaseService, useValue: { client } },
      ],
    });

    const service = TestBed.inject(OrdersService);
    await expect(service.transitionOrder('order-1', 'approved', 'in_production')).resolves.toBeUndefined();

    expect(update).toHaveBeenCalledWith({ status: 'in_production' });
    expect(eqId).toHaveBeenCalledWith('id', 'order-1');
    expect(eqStatus).toHaveBeenCalledWith('status', 'approved');
  });

  it('does not send an invalid status transition to the database', async () => {
    const from = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        OrdersService,
        { provide: SupabaseService, useValue: { client: { from } } },
      ],
    });

    const service = TestBed.inject(OrdersService);
    await expect(service.transitionOrder('order-1', 'dispatched', 'approved'))
      .rejects.toThrow('Cette transition de commande n’est pas autorisée.');
    expect(from).not.toHaveBeenCalled();
  });
});
