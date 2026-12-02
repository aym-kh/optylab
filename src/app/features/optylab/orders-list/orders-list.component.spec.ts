import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import type { OrderSummary } from '../../../shared/types';
import { OrdersService } from '../../../core/services/orders.service';
import { OrdersListComponent } from './orders-list.component';

describe('OrdersListComponent', () => {
  let fixture: ComponentFixture<OrdersListComponent>;
  let ordersService: { loadOrders: ReturnType<typeof vi.fn> };

  const orders: OrderSummary[] = [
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
    {
      id: 'order-2',
      orderNumber: 'ORD-2026-1002',
      status: 'submitted',
      totalTnd: 120,
      createdAt: '2026-12-01T11:00:00.000Z',
      createdBy: 'agent-2',
      createdByName: 'Karim Sales',
      opticianName: 'Vision du Sud',
      lensName: 'Rodenstock FreeForm',
    },
  ];

  beforeEach(async () => {
    ordersService = {
      loadOrders: vi.fn().mockResolvedValue(orders),
    };

    await TestBed.configureTestingModule({
      imports: [OrdersListComponent],
      providers: [
        { provide: OrdersService, useValue: ordersService },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersListComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('displays the current user orders and a create-order link', () => {
    expect(fixture.nativeElement.textContent).toContain('ORD-2026-1001');
    expect(fixture.nativeElement.textContent).toContain('Optique El Medina');
    expect(fixture.nativeElement.querySelector('a[href="/dashboard/optylab/dash"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('a[href="/dashboard/optylab/orders/new"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('a[href="/dashboard/optylab/orders/order-1"]')).toBeTruthy();
  });

  it('filters the table by order number', () => {
    const search = fixture.nativeElement.querySelector('input[type="search"]') as HTMLInputElement;
    search.value = '1002';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('ORD-2026-1002');
    expect(fixture.nativeElement.textContent).not.toContain('ORD-2026-1001');
  });
});
