import { Component, Input } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';

@Component({
  standalone: false,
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
