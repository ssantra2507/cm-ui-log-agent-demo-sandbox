import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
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
  enabled: boolean;
  oid: number;
}

export interface LegendsUpdateData {
  allIndicators: DictTerm[];
  enabledOIDs: number[];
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
  @Input() chartPalette: string = 'Bright';
  @Output() legendsUpdated = new EventEmitter<LegendsUpdateData>();

  legendItems: LegendItem[] = [];
  private currentPaletteColors: string[] = [];
  private previousEnabledState: Map<number, boolean> = new Map(); // Store previous toggle states for rollback

  constructor(private cdr: ChangeDetectorRef) {}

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
    } catch (error) {
      // Fallback to Bright palette colors if palette not found
      console.warn(`Palette "${this.chartPalette}" not found, using Bright as fallback`);
      const brightPalette = getPalette('Bright');
      this.currentPaletteColors = brightPalette.simpleSet || [];
    }
  }

  private updateLegendItems(enabledOIDs?: Set<number>, colorMap?: Map<number, string>): void {
    if (this.indicators && this.indicators.length > 0) {
      this.legendItems = this.indicators.map((indicator, index) => {
        // Use color from map if provided, otherwise use palette color by index
        const color =
          colorMap?.get(indicator?.OID) || this.currentPaletteColors[index % this.currentPaletteColors.length];

        return {
          name: indicator?.Name || '',
          color,
          enabled: enabledOIDs ? enabledOIDs.has(indicator?.OID) : true, // Use provided enabled state or default to true
          oid: indicator?.OID || 0,
        };
      });
    } else {
      // Fallback to default items if no indicators provided
      this.legendItems = [];
    }
  }

  setIndicators(indicators: DictTerm[], enabledOIDs?: Set<number>, colorMap?: Map<number, string>): void {
    this.indicators = indicators;
    this.updateLegendItems(enabledOIDs, colorMap);
  }

  onCheckboxClick(): void {
    // Save state before the checkbox toggle happens (before ngModel processes)
    this.savePreviousState();
  }

  onItemClick(item: LegendItem): void {
    // Save state before toggling
    this.savePreviousState();

    // Toggle the item
    item.enabled = !item.enabled;

    // Force immediate change detection to update checkbox UI
    this.cdr.detectChanges();

    // Emit changes asynchronously to allow checkbox to update visually first
    setTimeout(() => {
      this.emitLegendUpdates();
    }, 0);
  }

  onToggleChange(): void {
    // This is called AFTER checkbox changes via ngModel
    // State was already saved in onCheckboxClick()

    // Force immediate change detection to update checkbox UI
    this.cdr.detectChanges();

    // Emit the update asynchronously to allow UI to update first
    setTimeout(() => {
      this.emitLegendUpdates();
    }, 0);
  }

  private savePreviousState(): void {
    // Save the current state before making changes
    this.previousEnabledState.clear();
    this.legendItems.forEach((item) => {
      this.previousEnabledState.set(item.oid, item.enabled);
    });
  }

  public rollbackToggle(): void {
    // Revert to previous state if something went wrong
    this.legendItems.forEach((item) => {
      const previousState = this.previousEnabledState.get(item.oid);
      if (previousState !== undefined) {
        item.enabled = previousState;
      }
    });
    // Clear the saved state after rollback
    this.previousEnabledState.clear();
  }

  public clearPreviousState(): void {
    // Clear saved state after successful update
    this.previousEnabledState.clear();
  }

  private emitLegendUpdates(): void {
    // Create enabled state map
    const enabledOIDs = this.legendItems.filter((item) => item.enabled).map((item) => item.oid);

    // Emit data with enabled OIDs for filtering
    const updatedData: LegendsUpdateData = {
      allIndicators: this.indicators,
      enabledOIDs,
    };

    this.legendsUpdated.emit(updatedData);
  }

  open(): void {
    // Don't reset legend items on open - they should maintain their state
    this.modalRef?.nativeElement?.open();
  }

  close(): void {
    this.modalRef?.nativeElement?.close();
  }

  onClose(): void {
    this.close();
  }
}
