import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Breadcrumbs, type BreadcrumbItem } from '../../Shared/breadcrumbs/breadcrumbs';

@Component({
  selector: 'app-placeholder-container',
  standalone: true,
  imports: [Breadcrumbs],
  templateUrl: './placeholder-container.html',
  styleUrl: './placeholder-container.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlaceholderContainer {
  readonly breadcrumbs = input<BreadcrumbItem[]>([]);
  readonly moduleName = input<string>('Inicio');
  readonly branchName = input<string>('Sin sucursal');
}
