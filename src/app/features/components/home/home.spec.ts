import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';

import { AuthStore } from '../../../core/auth/auth.store';
import { Home } from './home';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [{
        provide: AuthStore,
        useValue: {
          user: signal({
            id: 'agent-1',
            email: 'sarah.sales@optiflow.demo',
            full_name: 'Sarah Sales',
            role: 'sales_agent',
          }),
        },
      }, provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the connected user full name in the greeting', () => {
    expect(fixture.nativeElement.textContent).toContain('Bonjour, Sarah Sales.');
  });

  it('routes the OptyLab app card to its dashboard', () => {
    expect(fixture.nativeElement.querySelector('a[href="/dashboard/optylab/dash"]')).toBeTruthy();
  });

  it('shows the demo notice when a module card is clicked', () => {
    fixture.nativeElement.querySelector('.miniGrid button').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      "Cette application est une démonstration et n'est pas connectée à VAGA.",
    );
  });
});
