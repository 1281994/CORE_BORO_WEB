import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BranchIndicator } from '../../components/branch-indicator/branch-indicator';
import { PlaceholderContainer } from '../../components/placeholder-container/placeholder-container';
import { AuthService } from '../login/Services/auth.service';
import { AppBranchSelection } from '../branches/branch-selection/branch-selection';
import type { Branch } from '../branches/Models/branches.types';
import { BranchesService } from '../branches/Services/branches.service';
import { PendingRequests } from '../pending-requests/pending-requests';
import { Pic } from '../pic/pic';
import { BranchForm } from '../branches/branch-form/branch-form';
import { AreaForm } from '../catalog/Areas/area-form/area-form';
import { Commerce } from '../catalog/commerce/commerce';
import { Breadcrumbs } from '../../Shared/breadcrumbs/breadcrumbs';
import type { BreadcrumbItem } from '../../Shared/breadcrumbs/breadcrumbs';
import { NavigationStateService } from '../../core/services/navigation-state.service';
import { Inbox } from '../credit/pages/inbox/inbox';
import { List } from "../credit/pages/list/list";
import { CreditTypeListComponent } from "../catalog/credit-types/list/list";
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    BranchIndicator,
    AppBranchSelection,
    PendingRequests,
    Pic,
    PlaceholderContainer,
    BranchForm,
    AreaForm,
    Commerce,
    Breadcrumbs,
    Inbox,
    List,
    CreditTypeListComponent
],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home implements OnInit {
  private readonly navigationState = inject(NavigationStateService);
  protected readonly selectedModule = this.navigationState.selectedModule;
  protected readonly selectedPlaceholder = this.navigationState.placeholder;
  protected readonly selectedBranch = signal<string | null>(null);
  protected readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly branchesService = inject(BranchesService);
  protected readonly authenticatedUserName = this.authService.authenticatedUserName;
  protected readonly branches = signal<string[]>([]);
  protected readonly isLoadingBranches = signal(false);
  protected readonly branchesLoadError = signal('');

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((queryParams) => {
        const branchFromQuery = queryParams.get('branch');
        this.selectedBranch.set(branchFromQuery && branchFromQuery.trim().length > 0 ? branchFromQuery : null);
      });

    this.loadBranches();
  }

  protected async goToHome(): Promise<void> {
    this.authService.clearAuthenticatedUserName();
    await this.router.navigate(['/login']);
  }

  protected selectBranch(branch: string): void {
    const normalizedBranch = branch.trim();
    this.selectedBranch.set(normalizedBranch);
    void this.router.navigate(['/home'], {
      queryParams: { branch: normalizedBranch },
      queryParamsHandling: 'merge',
    });
    this.navigationState.clearPlaceholder();
    this.navigationState.clearModule();
  }

  protected reloadBranches(): void {
    this.loadBranches();
  }

  protected getPlaceholderBreadcrumbs(): BreadcrumbItem[] {
    const placeholder = this.selectedPlaceholder();
    if (!placeholder) {
      return [{ label: 'Inicio', href: '/home' }];
    }

    return [
      { label: 'Inicio', href: '/home' },
      { label: placeholder, href: '/home' },
    ];
  }
  protected retryLoadBranches(): void {
    this.loadBranches();
  }

  private loadBranches(): void {
    this.isLoadingBranches.set(true);
    this.branchesLoadError.set('');

    this.branchesService.getAllBranches().subscribe({
      next: (response) => {
        const branchNames = this.getDistinctBranchNames(response);
        this.branches.set(branchNames);
        this.isLoadingBranches.set(false);
      },
      error: () => {
        this.branches.set([]);
        this.isLoadingBranches.set(false);
        this.branchesLoadError.set('No fue posible cargar las sucursales. Intenta nuevamente.');
      },
    });
  }

  private getDistinctBranchNames(branches: Branch[]): string[] {
    return [...new Set(branches.map((branch) => branch.branchName.trim()).filter((branchName) => branchName.length > 0))];
  }
}
