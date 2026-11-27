import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Loader } from '../../../components/loader/loader';

@Component({
  selector: 'app-branch-selection',
  standalone: true,
  imports: [Loader],
  templateUrl: './branch-selection.html',
  styleUrl: './branch-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppBranchSelection {
  readonly branches = input<string[]>([]);
  readonly branchSelected = output<string>();
  // recibe desde el padre si debe mostrar estado de carga
  readonly isLoading = input<boolean>(false);

  protected onSelectBranch(branch: string): void {
    this.branchSelected.emit(branch);
  }
}
