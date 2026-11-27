import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-pending-requests-step-six',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule],
  templateUrl: './pending-requests-step-six.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingRequestsStepSixComponent {
  @Input({ required: true }) vm!: any;
}
