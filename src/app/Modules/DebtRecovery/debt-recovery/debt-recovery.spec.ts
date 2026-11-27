import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DebtRecovery } from './debt-recovery';

describe('DebtRecovery', () => {
  let component: DebtRecovery;
  let fixture: ComponentFixture<DebtRecovery>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DebtRecovery]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DebtRecovery);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
