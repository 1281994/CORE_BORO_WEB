import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'app-pending-requests-step-two',
  standalone: true,
  imports: [],
  templateUrl: './pending-requests-step-two.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingRequestsStepTwoComponent {
  @Input({ required: true }) vm!: any;
}
