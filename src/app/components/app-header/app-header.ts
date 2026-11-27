import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-app-header',
  standalone: true,
  imports: [],
  templateUrl: './app-header.html',
  styleUrl: './app-header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHeader {
  readonly userName = input('');
  readonly menuToggle = output<void>();
  readonly logoutClick = output<void>();

  protected toggleMenu(): void {
    this.menuToggle.emit();
  }

  protected logout(): void {
    this.logoutClick.emit();
  }
}
