import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
@Component({
  selector: 'cm-app-qualifying-criteria-tab',
  templateUrl: './qualifying-criteria-tab.component.html',
  styleUrls: ['./qualifying-criteria-tab.component.scss'],
})
export class QualifyingCriteriaTabComponent implements OnChanges {
  @Input() description: string;
  private maxlen: number = 32500;
  public charCounter: string = `0/${this.maxlen} characters`;
  @Input() theModel;
  @Input() theForm: FormGroup;
  @Input() placeHolder: string;
  constructor(protected fb: FormBuilder, protected customValidators: CMValidators) {}
  spellCheckerInit = false;
  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.theModel) {
      this.theForm.get('qualifyingCriteria')?.patchValue(this.theModel);
    }
  }

  get qualifyingC() {
    return this.theForm.get('qualifyingTab') as FormGroup;
  }
  updateCharCount($event) {
    this.charCounter = $event;
  }
  /** check spelling */
  checkSpelling() {
    if (!this.spellCheckerInit) {
      Utilities.refreshKeyotiControls();
      this.spellCheckerInit = true;
    }
  }
}
