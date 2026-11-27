import { ChangeDetectionStrategy, Component, Input, computed, viewChild } from '@angular/core';
import { GoogleMapsModule, MapInfoWindow, MapMarker } from '@angular/google-maps';
import { ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-pending-requests-step-three',
  standalone: true,
  imports: [ReactiveFormsModule, GoogleMapsModule],
  templateUrl: './pending-requests-step-three.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingRequestsStepThreeComponent {
  @Input({ required: true }) vm!: any;

  private readonly markerInfoWindow = viewChild(MapInfoWindow);
  protected readonly markerInfoWindowOptions = computed<google.maps.InfoWindowOptions>(() => ({
    disableAutoPan: true,
    maxWidth: 280,
  }));
  protected hoveredMarkerTitle = '';

  protected openMarkerHover(marker: MapMarker, title: string): void {
    this.hoveredMarkerTitle = title;
    this.markerInfoWindow()?.open(marker);
  }

  protected closeMarkerHover(): void {
    this.markerInfoWindow()?.close();
    this.hoveredMarkerTitle = '';
  }
}
