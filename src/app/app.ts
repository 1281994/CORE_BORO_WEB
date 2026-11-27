import { ChangeDetectionStrategy, Component, inject, ViewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmModal } from "./Shared/confirm-modal/confirm-modal";
import { ConfirmService } from './core/services/confirm.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ConfirmModal],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App {
  private readonly confirmService = inject(ConfirmService);

  @ViewChild('confirmModal') set confirmModal(modal: ConfirmModal) {
    if (modal) {
      this.confirmService.registerModal(modal);
    }
  }
}
