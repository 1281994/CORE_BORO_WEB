import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class NavigationStateService {
  readonly placeholder = signal<string | null>(null);
  readonly selectedModule = signal<
    | 'pic'
    | 'pending-requests'
    | 'credit-inbox'
    | 'credit-list'
    | 'branch-form'
    | 'area-form'
    | 'commerce-form'
    | 'credit-type'
    | null
  >(null);

  setPlaceholder(moduleName: string): void {
    this.placeholder.set(moduleName.trim());
    this.selectedModule.set(null);
  }

  setModule(
    moduleName: 'pic' | 'pending-requests' | 'credit-inbox' | 'credit-list' | 'branch-form' | 'area-form' | 'commerce-form' | 'credit-type',
  ): void {
    this.selectedModule.set(moduleName);
    this.placeholder.set(null);
  }

  clearPlaceholder(): void {
    this.placeholder.set(null);
  }

  clearModule(): void {
    this.selectedModule.set(null);
  }
}
