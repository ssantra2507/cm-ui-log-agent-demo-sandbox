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

  @Input() Inquiry: boolean;
  @Input() GenerateDocument: boolean;
  @Input() moduleInfo!: ReporTrackDataInput;
  @Output() isFormValid = new EventEmitter<void>();
  @Output() modalClick = new EventEmitter<void>();

  onGenerateButtonClick() {
    this.isFormValid.emit();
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
}
