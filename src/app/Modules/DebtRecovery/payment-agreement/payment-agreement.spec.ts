import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PaymentAgreement } from './payment-agreement';

describe('PaymentAgreement', () => {
  let component: PaymentAgreement;
  let fixture: ComponentFixture<PaymentAgreement>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentAgreement]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PaymentAgreement);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
