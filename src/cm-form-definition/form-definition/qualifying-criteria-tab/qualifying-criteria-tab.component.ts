import { Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
@Component({
  selector: 'cm-app-qualifying-criteria-tab',
  templateUrl: './qualifying-criteria-tab.component.html',
  styleUrls: ['./qualifying-criteria-tab.component.scss'],
})
export class QualifyingCriteriaTabComponent implements OnInit, OnChanges {
  @Input() description: string;
  theForm = this.getDefaultFormDefinition();
  constructor(protected fb: FormBuilder) {}

  ngOnInit(): void {}
  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.description && this.description) {
      this.theForm.get('qualifyingCriteria').setValue(this.description);
    }
  }
  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      qualifyingCriteria: new FormControl(''),
    });
  }
}
