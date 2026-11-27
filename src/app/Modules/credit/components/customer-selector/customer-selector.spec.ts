import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CustomerSelector } from './customer-selector';

describe('CustomerSelector', () => {
  let component: CustomerSelector;
  let fixture: ComponentFixture<CustomerSelector>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomerSelector]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CustomerSelector);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
