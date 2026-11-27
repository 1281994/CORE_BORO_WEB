import { ChangeDetectionStrategy, Component, EventEmitter, Output, signal, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PicService } from '../../../pic/Services/pic.service';
import { PicCustomerItem } from '../../../pic/Models/pic.types';
import { Loader } from '../../../../components/loader/loader';

@Component({
  selector: 'app-customer-selector',
  standalone: true,
  imports: [CommonModule, FormsModule, Loader],
  templateUrl: './customer-selector.html',
  styleUrl: './customer-selector.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerSelector {
  private readonly picService = inject(PicService);

  @Output() customerSelected = new EventEmitter<PicCustomerItem>();
  @Output() cancel = new EventEmitter<void>();

  protected readonly customers = signal<PicCustomerItem[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly loadError = signal('');
  protected readonly searchTerm = signal('');
  protected readonly currentPage = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly totalItems = signal(0);
  protected readonly totalPages = signal(1);

  protected readonly filteredCustomers = computed(() => {
    const term = this.searchTerm().toLowerCase();
    if (!term) return this.customers();
    return this.customers().filter(c =>
      c.fullName?.toLowerCase().includes(term) ||
      c.identityCard?.toLowerCase().includes(term)
    );
  });

  constructor() {
    this.loadCustomers();
  }

  protected loadCustomers(): void {
    this.isLoading.set(true);
    this.loadError.set('');

    this.picService.getAllCustomers(this.currentPage(), this.pageSize())
      .subscribe({
        next: (response) => {
          this.customers.set(response.items ?? []);
          this.totalItems.set(response.totalItems ?? 0);
          this.totalPages.set(Math.max(response.totalPages ?? 1, 1));
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
          this.loadError.set('No fue posible cargar los clientes.');
        }
      });
  }

  protected selectCustomer(customer: PicCustomerItem): void {
    this.customerSelected.emit(customer);
  }

  protected onCancel(): void {
    this.cancel.emit();
  }

  protected setPage(page: number): void {
    if (page < 1 || page > this.totalPages()) return;
    this.currentPage.set(page);
    this.loadCustomers();
  }

  protected formatIdentityCard(value: string | null): string {
    if (!value) return '-';
    // Formatear cédula: 001-010101-0000A
    if (value.length === 14) {
      return `${value.substring(0, 3)}-${value.substring(3, 9)}-${value.substring(9, 13)}${value.substring(13)}`;
    }
    return value;
  }
}