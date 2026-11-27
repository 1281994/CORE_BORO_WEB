import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-pending-requests-step-one',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule],
  templateUrl: './pending-requests-step-one.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingRequestsStepOneComponent {
  @Input({ required: true }) vm!: any;
}
