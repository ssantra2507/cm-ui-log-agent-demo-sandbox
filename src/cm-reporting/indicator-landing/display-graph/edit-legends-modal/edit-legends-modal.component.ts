import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DictTerm } from 'projects/cm-midas-api';
import { FormsModule } from '@angular/forms';
import { getPalette } from 'devextreme/viz/palette';

export interface LegendItem {
  name: string;
  color: string;
  seriesKey: string; // Format: "indicatorOID-facilityOID"
}

@Component({
  selector: 'cm-app-edit-legends-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './edit-legends-modal.component.html',
  styleUrl: './edit-legends-modal.component.scss',
})
export class EditLegendsModalComponent implements OnInit, OnChanges {
  // eslint-disable-next-line no-undef
  @ViewChild('modal') modalRef!: ElementRef<HTMLSymplModalElement>;
  @Input() indicators: DictTerm[] = [];
  @Input() facilities: DictTerm[] = [];
  @Input() chartPalette: string = 'Bright';

  legendItems: LegendItem[] = [];
  private currentPaletteColors: string[] = [];

  constructor() {}

  ngOnInit(): void {
    this.updatePaletteColors();
    this.updateLegendItems();
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Update colors when palette changes
    if (changes.chartPalette && !changes.chartPalette.firstChange) {
      this.updatePaletteColors();
      this.updateLegendItems();
    }
  }

  private updatePaletteColors(): void {
    try {
      // Get colors from DevExtreme palette
      const palette = getPalette(this.chartPalette);
      this.currentPaletteColors = palette.simpleSet || [];
    } catch (_error) {
      // Fallback to Bright palette colors if palette not found
      console.warn(`Palette "${this.chartPalette}" not found, using Bright as fallback`);
      const brightPalette = getPalette('Bright');
      this.currentPaletteColors = brightPalette.simpleSet || [];
    }
  }

  private updateLegendItems(colorMap?: Map<string, string>): void {
    if (this.indicators && this.indicators.length > 0 && this.facilities && this.facilities.length > 0) {
      // Create legend items for each indicator-facility combination
      this.legendItems = [];
      let colorIndex = 0;

      this.indicators.forEach((indicator) => {
        this.facilities.forEach((facility) => {
          const seriesKey = `${indicator.OID}-${facility.OID}`;
          // Use color from map if provided, otherwise use palette color by index
          const color =
            colorMap?.get(seriesKey) || this.currentPaletteColors[colorIndex % this.currentPaletteColors.length];

          // Format: "Indicator Name (Facility Name)"
          const name = `${indicator?.Name || ''} (${facility?.Name || ''})`;

          this.legendItems.push({
            name,
            color,
            seriesKey,
          });

          colorIndex++;
        });
      });
    } else {
      // Fallback to default items if no indicators or facilities provided
      this.legendItems = [];
    }
  }

  setIndicators(indicators: DictTerm[], facilities: DictTerm[], colorMap?: Map<string, string>): void {
    this.indicators = indicators;
    this.facilities = facilities;
    this.updateLegendItems(colorMap);
  }

  open(): void {
    this.modalRef?.nativeElement?.open();
  }

  close(): void {
    this.modalRef?.nativeElement?.close();
  }

  onClose(): void {
    this.close();
  }
}
