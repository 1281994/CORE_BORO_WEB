import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewPaymentForm } from './new-payment-form';

describe('NewPaymentForm', () => {
  let component: NewPaymentForm;
  let fixture: ComponentFixture<NewPaymentForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewPaymentForm]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NewPaymentForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
