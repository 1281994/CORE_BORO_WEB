import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreditStatus } from './credit-status';

describe('CreditStatus', () => {
  let component: CreditStatus;
  let fixture: ComponentFixture<CreditStatus>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreditStatus]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CreditStatus);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
