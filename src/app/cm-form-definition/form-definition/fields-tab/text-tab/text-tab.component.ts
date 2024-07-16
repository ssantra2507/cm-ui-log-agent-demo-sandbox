import { Component, Input } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { FieldTabService } from 'src/app/cm-services/core/field-tab.service';

@Component({
  selector: 'cm-app-text-tab',
  templateUrl: './text-tab.component.html',
  styleUrls: ['./text-tab.component.scss'],
})
export class TextTabComponent {
  @Input() definitionGridData;

  constructor(private fieldTabService: FieldTabService) {}

  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }
}
