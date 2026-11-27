import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PaymentAgreementList } from './payment-agreement-list';

describe('PaymentAgreementList', () => {
  let component: PaymentAgreementList;
  let fixture: ComponentFixture<PaymentAgreementList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentAgreementList]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PaymentAgreementList);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
