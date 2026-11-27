import { Component, Input, Output, EventEmitter, signal } from '@angular/core';

@Component({
  selector: 'app-actions-menu',
  standalone: true,
  templateUrl: './actions-menu.html'
})
export class ActionsMenuComponent {
  @Input() disabled = false;
  @Output() detail = new EventEmitter<void>();
  @Output() edit = new EventEmitter<void>();
  @Output() download = new EventEmitter<void>();
  @Output() createCreditRequest = new EventEmitter<void>();

  protected readonly menuOpen = signal(false);

  toggleMenu() {
    this.menuOpen.update(open => !open);
  }

  closeMenu() {
    this.menuOpen.set(false);
  }

  onDetail() {
    this.detail.emit();
    this.closeMenu();
  }
  onEdit() {
    this.edit.emit();
    this.closeMenu();
  }
  onDownload() {
    this.download.emit();
    this.closeMenu();
  }
  onCreateCreditRequest() {
    this.createCreditRequest.emit();
    this.closeMenu();
  }
}
