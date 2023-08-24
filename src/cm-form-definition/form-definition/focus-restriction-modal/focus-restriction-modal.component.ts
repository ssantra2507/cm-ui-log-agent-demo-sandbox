import { Component, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'cm-app-focus-restriction-modal',
  templateUrl: './focus-restriction-modal.component.html',
  styleUrls: ['./focus-restriction-modal.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class FocusRestrictionModalComponent {
  constructor() {}
  protected tableData: any = [
    { code: '172', description: 'SAMC ONCOLOGY MEDICAL' },
    { code: '22E', description: '220Fast' },
    { code: '172', description: '220Fast' },
  ];
}
