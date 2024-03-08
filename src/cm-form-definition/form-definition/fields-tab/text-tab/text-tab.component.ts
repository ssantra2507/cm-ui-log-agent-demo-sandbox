import { Component, Input } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-app-text-tab',
  templateUrl: './text-tab.component.html',
  styleUrls: ['./text-tab.component.scss'],
})
export class TextTabComponent {
  @Input() definitionGridData;

  constructor() {}

  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }
}
