import { Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
@Component({
  selector: 'cm-app-qualifying-criteria-tab',
  templateUrl: './qualifying-criteria-tab.component.html',
  styleUrls: ['./qualifying-criteria-tab.component.scss'],
})
export class QualifyingCriteriaTabComponent implements OnInit, OnChanges {
  @Input() description: string;
  private maxlen: number = 32500;
  public charCounter: string = `0/${this.maxlen} characters`;
  theForm = this.getDefaultFormDefinition();
  constructor(protected fb: FormBuilder, protected customValidators: CMValidators) {}
  spellCheckerInit = false;
  ngOnInit(): void {}
  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.description && this.description) {
      this.theForm.get('qualifyingCriteria').setValue(this.description);
    }
  }
  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      qualifyingCriteria: new FormControl(''),
      textareaCharGroup: this.fb.group({
        textareaChar: ['', [this.customValidators.noInvalidCacheCharacters()]],
      }),
    });
  }
  get textareaCharGroup() {
    return this.theForm.get('textareaCharGroup') as FormGroup;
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
