import { Component, Input, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { ImageTabTestIds } from './image-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-image-tab',
  templateUrl: './image-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./image-tab.component.scss'],
})
export class ImageTabComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = ImageTabTestIds;


  @Input() definitionGridData: FormGroup;
  constructor(public fieldTabService: FieldTabService) {}

  ngOnInit(): void {}

  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }
}
