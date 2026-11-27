import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-branch-indicator',
  standalone: true,
  imports: [],
  templateUrl: './branch-indicator.html',
  styleUrl: './branch-indicator.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BranchIndicator {
  readonly branch = input<string | null>(null);
}
