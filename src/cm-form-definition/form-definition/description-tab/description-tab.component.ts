import { Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
@Component({
  selector: 'cm-app-description-tab',
  templateUrl: './description-tab.component.html',
  styleUrls: ['./description-tab.component.scss']
})
export class DescriptionTabComponent implements OnInit, OnChanges  {
  @Input() description: string;
  theForm = this.getDefaultFormDefinition();
  constructor(
    protected fb: FormBuilder) {
  }
  ngOnInit(): void {
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (changes.description && this.description) {
      this.theForm.get('Description').setValue(this.description);
    }
  }
  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      Description: new FormControl('')
    });
  }
}
