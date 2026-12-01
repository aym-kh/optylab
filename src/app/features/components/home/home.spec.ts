import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';

import { AuthStore } from '../../../core/auth/auth.store';
import { Home } from './home';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [{ provide: AuthStore, useValue: { user: signal(null) } }],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the demo notice when a module card is clicked', () => {
    fixture.nativeElement.querySelector('.miniGrid button').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      "Cette application est une démonstration et n'est pas connectée à VAGA.",
    );
  });
});
