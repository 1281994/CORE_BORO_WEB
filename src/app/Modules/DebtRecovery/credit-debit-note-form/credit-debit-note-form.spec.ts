import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreditDebitNoteForm } from './credit-debit-note-form';

describe('CreditDebitNoteForm', () => {
  let component: CreditDebitNoteForm;
  let fixture: ComponentFixture<CreditDebitNoteForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreditDebitNoteForm]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CreditDebitNoteForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
