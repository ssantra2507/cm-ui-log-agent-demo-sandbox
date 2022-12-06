import { Component, Input, OnInit } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
@Component({
  selector: 'cm-app-description-tab',
  templateUrl: './description-tab.component.html',
  styleUrls: ['./description-tab.component.scss']
})
export class DescriptionTabComponent implements OnInit {
  @Input() description: string;
  theForm = this.getDefaultFormDefinition();
  constructor(
    protected fb: FormBuilder) {
  }
  ngOnInit(): void {
    console.log('inside DescriptionTabComponent')
    console.log(this.description)
    if(this.description !== undefined){
      this.theForm.get('Description').setValue(this.description);
    }
  }
  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      Description: new FormControl('')
    });
  }
}
