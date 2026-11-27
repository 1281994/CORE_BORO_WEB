import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreditTypes } from './credit-types';

describe('CreditTypes', () => {
  let component: CreditTypes;
  let fixture: ComponentFixture<CreditTypes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreditTypes]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CreditTypes);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
