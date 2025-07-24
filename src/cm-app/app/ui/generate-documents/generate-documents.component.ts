import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';

export interface ReporTrackDataInput {
  functionCode: string;
  EncounterOID: string;
  EpisodeOID: string;
  UserOID: number;
  LookupID?: number; // optional
  PageSize: number;
  DictNum: string;
  FocusOID?: number; // optional
  FocusName?: string; // optional
}

@Component({
  selector: 'cm-app-generate-documents',
  standalone: true,
  imports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './generate-documents.component.html',
  styleUrl: './generate-documents.component.scss',
})
export class GenerateDocumentsComponent {
  @ViewChild('Overlay', { static: false }) Overlay!: ElementRef;
  @ViewChild('item1', { static: true }) item1!: ElementRef;
  @ViewChild('item2', { static: true }) item2!: ElementRef;

  @Input() Inquiry: boolean;
  @Input() GenerateDocument: boolean;
  @Input() moduleInfo!: ReporTrackDataInput;
  @Output() isFormValid = new EventEmitter<void>();
  @Output() modalClick = new EventEmitter<void>();

  onGenerateButtonClick() {
    // this.isFormValid.emit();
    this.modalClick.emit();
  }

  //Toggle dropdown overlay
  toolsMenuSelected() {
    const panel = this.Overlay.nativeElement;
    if (panel.visible) {
      panel.hide();
    } else {
      panel.show();
    }
  }

  // When an item is selected, deselect the other one
  async onItemSelect(selectedItem: string) {
    if (selectedItem === 'item1') {
      const isItem2Selected = this.item2.nativeElement.selected;
      if (isItem2Selected) {
        await this.item2.nativeElement.deselectItem();
      }
      setTimeout(() => {
        this.item1.nativeElement.deselectItem();
      }, 1000);
    } else if (selectedItem === 'item2') {
      const isItem1Selected = this.item1.nativeElement.selected;
      if (isItem1Selected) {
        await this.item1.nativeElement.deselectItem();
      }
      setTimeout(() => {
        this.item2.nativeElement.deselectItem();
      }, 1000);
    }
  }
}
