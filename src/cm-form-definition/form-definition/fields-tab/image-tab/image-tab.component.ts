import { Component, Input, OnInit } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';

@Component({
  standalone: false,
  selector: 'cm-app-image-tab',
  templateUrl: './image-tab.component.html',
  styleUrls: ['./image-tab.component.scss'],
})
export class ImageTabComponent implements OnInit {
  @Input() definitionGridData: FormGroup;
  constructor(public fieldTabService: FieldTabService) {}

  ngOnInit(): void {}

  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }
}
