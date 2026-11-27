import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'app-pending-requests-step-four',
  standalone: true,
  imports: [ReactiveFormsModule, NgOptimizedImage, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  templateUrl: './pending-requests-step-four.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingRequestsStepFourComponent {
  @Input({ required: true }) vm!: any;
}
