import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Breadcrumbs } from '../../../Shared/breadcrumbs/breadcrumbs';
import { PicUpdateCustomerForm } from './pic-update-customer-form';
import type { PicCustomerItem } from '../Models/pic.types';
import { NavigationStateService } from '../../../core/services/navigation-state.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-pic-edit-page',
  standalone: true,
  imports: [CommonModule, Breadcrumbs, PicUpdateCustomerForm],
  templateUrl: './pic-edit.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PicEditPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly navigationState = inject(NavigationStateService);

  protected readonly branch = signal<string | null>(null);
  protected readonly customer = signal<PicCustomerItem | null>(null);
  protected readonly customerId = signal<number | null>(null);

  ngOnInit(): void {
    const navState = (this.router.getCurrentNavigation()?.extras.state ?? window.history.state) as { customer?: PicCustomerItem } | undefined;
    if (navState?.customer) {
      this.customer.set(navState.customer);
    }

    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const idParam = params.get('customerId');
      const parsedId = idParam ? Number(idParam) : NaN;
      this.customerId.set(Number.isFinite(parsedId) ? parsedId : null);
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((queryParams) => {
      const branchParam = queryParams.get('branch');
      this.branch.set(branchParam && branchParam.trim().length > 0 ? branchParam.trim() : null);
    });
  }

  protected onCancel(): void {
    this.navigateBack();
  }

  protected onUpdated(): void {
    this.navigateBack();
  }

  private navigateBack(): void {
    this.navigationState.setModule('pic');
    const queryParams = this.branch() ? { branch: this.branch() } : undefined;
    void this.router.navigate(['/home'], { queryParams });
  }
}
