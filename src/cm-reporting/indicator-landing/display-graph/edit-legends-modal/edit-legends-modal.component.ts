import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface LegendItem {
  name: string;
  color: string;
}

@Component({
  selector: 'cm-app-edit-legends-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './edit-legends-modal.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './edit-legends-modal.component.scss',
})
export class EditLegendsModalComponent {
  // eslint-disable-next-line no-undef
  @ViewChild('modal') modalRef!: ElementRef<HTMLSymplModalElement>;

  legendItems: LegendItem[] = [];

  constructor() {}

  /**
   * Set legend items directly from the parent component
   * @param items - Array of legend items with names and colors from the actual chart
   */
  setLegendItems(items: LegendItem[]): void {
    this.legendItems = items;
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
