import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreditsOverdue } from './credits-overdue';

describe('CreditsOverdue', () => {
  let component: CreditsOverdue;
  let fixture: ComponentFixture<CreditsOverdue>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreditsOverdue]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CreditsOverdue);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
