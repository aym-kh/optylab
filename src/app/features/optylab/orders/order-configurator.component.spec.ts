import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuthStore } from '../../../core/auth/auth.store';
import type {
  LensOption,
  OpticianOption,
  OrderOptions,
} from '../../../shared/types';
import { OrdersService } from '../../../core/services/orders.service';
import { OrderConfiguratorComponent } from './order-configurator.component';

describe('OrderConfiguratorComponent', () => {
  let fixture: ComponentFixture<OrderConfiguratorComponent>;
  let ordersService: {
    loadOptions: ReturnType<typeof vi.fn>;
    createOrder: ReturnType<typeof vi.fn>;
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
    const options: OrderOptions = { opticians: [optician], lenses: [lens] };
    ordersService = {
      loadOptions: vi.fn().mockResolvedValue(options),
      createOrder: vi.fn().mockResolvedValue({
        id: 'order-1',
        orderNumber: 'ORD-2026-1234',
        submitted: true,
      }),
    };

    await TestBed.configureTestingModule({
      imports: [OrderConfiguratorComponent],
      providers: [
        {
          provide: AuthStore,
          useValue: {
            user: signal({
              id: 'agent-1',
              email: 'sarah.sales@optiflow.demo',
              full_name: 'Sarah Sales',
              role: 'sales_agent',
            }),
          },
        },
        { provide: OrdersService, useValue: ordersService },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderConfiguratorComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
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
});
