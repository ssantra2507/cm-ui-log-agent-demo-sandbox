import { Component, Input } from '@angular/core';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components/dist/types/model/SymplRadioGroupOption.model';

@Component({
  selector: 'cm-app-response-select-multiple',
  templateUrl: './response-select-multiple.component.html',
  styleUrls: ['./response-select-multiple.component.scss'],
})
export class ResponseSelectMultipleComponent {
  @Input() responseTypeTitle;
  @Input() definitionGridData;
  displayOrderCollection = [];
  radioOptions: ISymplRadioGroupOption[] = [
    {
      key: 'All',
      text: 'All',
    },
    {
      key: 'Selected',
      text: 'Selected',
    },
    {
      key: 'BeginEnd',
      text: 'BeginEnd',
    },
  ];
  constructor() {}

  radioCallback(event) {
    console.log(event);
  }
}
