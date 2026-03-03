import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, Input, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DictTerm } from 'projects/cm-midas-api';

export interface LegendItem {
  name: string;
  color: string;
}

@Component({
  selector: 'cm-app-edit-legends-modal',
  standalone: true,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './edit-legends-modal.component.html',
  styleUrl: './edit-legends-modal.component.scss',
})
export class EditLegendsModalComponent implements OnInit {
  // eslint-disable-next-line no-undef
  @ViewChild('modal') modalRef!: ElementRef<HTMLSymplModalElement>;
  @Input() indicators: DictTerm[] = [];
  @Input() chartPalette: string = 'Bright';

  legendItems: LegendItem[] = [];
  ngOnInit(): void {
    this.updateLegendItems();
  }

  private updateLegendItems(): void {
    if (this.indicators && this.indicators.length > 0) {
      this.legendItems = this.indicators.map((indicator) => ({
        name: indicator?.Name || '',
        color: '#636363',
      }));
    } else {
      // Fallback to default items if no indicators provided
      this.legendItems = [];
    }
  }

  setIndicators(indicators: DictTerm[]): void {
    this.indicators = indicators;
    this.updateLegendItems();
  }

  open(): void {
    this.updateLegendItems();
    this.modalRef?.nativeElement?.open();
  }

  close(): void {
    this.modalRef?.nativeElement?.close();
  }

  onClose(): void {
    this.close();
  }
}
