import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { OptyLabDashboardComponent } from './optylab-dashboard.component';

describe('OptyLabDashboardComponent', () => {
  let fixture: ComponentFixture<OptyLabDashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OptyLabDashboardComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(OptyLabDashboardComponent);
    fixture.detectChanges();
  });

  it('links to the existing orders screen and the CRM placeholder', () => {
    expect(fixture.nativeElement.querySelector('a[href="/dashboard/optylab/orders"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('a[href="/dashboard/optylab/crm"]')).toBeTruthy();
  });
});
