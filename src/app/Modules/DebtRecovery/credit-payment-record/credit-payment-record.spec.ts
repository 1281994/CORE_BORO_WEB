import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreditPaymentRecord } from './credit-payment-record';

describe('CreditPaymentRecord', () => {
  let component: CreditPaymentRecord;
  let fixture: ComponentFixture<CreditPaymentRecord>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreditPaymentRecord]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CreditPaymentRecord);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
