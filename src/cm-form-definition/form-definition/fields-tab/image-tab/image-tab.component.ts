import { Component, Input, OnInit } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-app-image-tab',
  templateUrl: './image-tab.component.html',
  styleUrls: ['./image-tab.component.scss'],
})
export class ImageTabComponent implements OnInit {
  @Input() definitionGridData: FormGroup;

  ngOnInit(): void {}

  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }
}
