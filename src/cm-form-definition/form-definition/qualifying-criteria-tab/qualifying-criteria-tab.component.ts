import { Component, Input, OnChanges, OnInit, SimpleChanges, ViewEncapsulation } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
@Component({
  standalone: false,
  selector: 'cm-app-qualifying-criteria-tab',
  templateUrl: './qualifying-criteria-tab.component.html',
  styleUrls: ['./qualifying-criteria-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class QualifyingCriteriaTabComponent implements OnInit, OnChanges {
  @Input() description: string;
  private maxlen: number = 32500;
  public charCounter: string = `0/${this.maxlen} characters`;
  @Input() theModel;
  @Input() theForm: FormGroup;
  @Input() placeHolder: string;
  constructor(protected fb: FormBuilder, protected customValidators: CMValidators) {}

  /** Run spellcheck on init */
  ngOnInit(): void {
    this.checkSpelling();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.theModel) {
      this.theForm?.get('qualifyingCriteria')?.patchValue(this.theModel);
      this.theForm?.markAsPristine();
      this.checkSpelling();
    }
  }
  updateCharCount($event) {
    this.charCounter = $event;
  }
  /** check spelling */
  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }
}
