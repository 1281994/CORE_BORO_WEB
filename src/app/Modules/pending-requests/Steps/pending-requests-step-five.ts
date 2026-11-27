import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'app-pending-requests-step-five',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  templateUrl: './pending-requests-step-five.html',
  changeDetection: ChangeDetectionStrategy.Default,
})
export class PendingRequestsStepFiveComponent {
  @Input({ required: true }) vm!: any;
}
