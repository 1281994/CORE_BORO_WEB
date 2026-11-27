import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { SidebarOptionSelection, SidebarSection } from './sidebar-menu.types';

@Component({
  selector: 'app-sidebar-menu',
  standalone: true,
  imports: [],
  templateUrl: './sidebar-menu.html',
  styleUrl: './sidebar-menu.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarMenu {
  readonly open = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly sections = input<SidebarSection[]>([]);
  readonly expandedSection = input<string | null>(null);
  readonly selectedSection = input<string | null>(null);

  readonly sectionToggle = output<string>();
  readonly optionSelect = output<SidebarOptionSelection>();

  protected toggleSection(sectionLabel: string): void {
    if (this.disabled()) {
      return;
    }

    this.sectionToggle.emit(sectionLabel);
  }

  protected selectOption(option: string, section: string): void {
    if (this.disabled()) {
      return;
    }

    this.optionSelect.emit({ option, section });
  }

  protected isSectionExpanded(sectionLabel: string): boolean {
    return this.expandedSection() === sectionLabel;
  }

  protected isSectionSelected(sectionLabel: string): boolean {
    return this.selectedSection() === sectionLabel;
  }
}
