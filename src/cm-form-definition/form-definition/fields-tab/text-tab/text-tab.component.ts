import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { TextTabTestIds } from './text-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-text-tab',
  templateUrl: './text-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./text-tab.component.scss'],
})
export class TextTabComponent {
  readonly testIds: Readonly<Record<string, string>> = TextTabTestIds;


  @Input() definitionGridData;
  /** Locks Text Format and Default area code (an RDE database TEXT row takes its format from the database). */
  @Input() disable = false;

  constructor(private fieldTabService: FieldTabService) {}

  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }
}
