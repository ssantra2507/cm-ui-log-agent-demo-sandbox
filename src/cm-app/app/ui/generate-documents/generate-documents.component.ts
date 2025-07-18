import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, ViewChild } from '@angular/core';

export interface ISymplListOption {
  key: number;
  text: string;
  icon: string;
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
  @ViewChild('toolsOverlay', { static: false }) toolsOverlay!: ElementRef;

  toolsItem = [
    {
      key: 'C',
      text: 'Generate Documents',
      icon: 'si-file-plus-2',
    },
  ];

  listReviews: ISymplListOption[] = [
    { key: 0, icon: 'si-file-plus', text: 'A-wing' },
    { key: 2, icon: 'si-file-plus', text: 'B-wing' },
  ];

  toolsMenuSelected(event) {
    console.log(event);
    const panel = this.toolsOverlay.nativeElement;

    if (panel.visible) {
      panel.hide();
    } else {
      panel.show();
    }
  }
}
