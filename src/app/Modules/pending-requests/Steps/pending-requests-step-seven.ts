import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { GoogleMapsModule } from '@angular/google-maps';

@Component({
  selector: 'app-pending-requests-step-seven',
  standalone: true,
  imports: [GoogleMapsModule],
  templateUrl: './pending-requests-step-seven.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingRequestsStepSevenComponent {
  @Input({ required: true }) vm!: any;
}
