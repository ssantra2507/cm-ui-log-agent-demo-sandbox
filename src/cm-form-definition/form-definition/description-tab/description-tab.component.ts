import { Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
@Component({
  selector: 'cm-app-description-tab',
  templateUrl: './description-tab.component.html',
  styleUrls: ['./description-tab.component.scss'],
})
export class DescriptionTabComponent implements OnInit, OnChanges {
  @Input() description: string;
  private maxlen: number = 32500;
  public charCounter: string = `0/${this.maxlen} characters`;
  theForm = this.getDefaultFormDefinition();
  constructor(protected fb: FormBuilder, protected customValidators: CMValidators) {}
  ngOnInit(): void {}
  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.description && this.description) {
      this.theForm.get('Description').setValue(this.description);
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
}
