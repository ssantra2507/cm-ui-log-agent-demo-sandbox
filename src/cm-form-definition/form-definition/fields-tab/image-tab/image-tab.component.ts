import { Component, Input, OnInit } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';

@Component({
  selector: 'cm-app-image-tab',
  templateUrl: './image-tab.component.html',
  styleUrls: ['./image-tab.component.scss'],
})
export class ImageTabComponent implements OnInit {
  @Input() definitionGridData: FormGroup;
  constructor(private fieldTabService: FieldTabService) {}

  ngOnInit(): void {}

  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }
  public onChange(status) {
    const checkform = this.fieldTabService?.customizeFormValidate(this.definitionGridData);
    if (status && checkform.status === 'INVALID') {
      this.fieldTabService.tabvalid.next(true);
    } else if (!status && checkform.status === 'INVALID') {
      this.fieldTabService.tabvalid.next(true);
    } else {
      this.fieldTabService.tabvalid.next(false);
    }
  }
}
