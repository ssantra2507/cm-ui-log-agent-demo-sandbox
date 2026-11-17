import { Component, OnInit, Input, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { MidasFunctions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UiFaControlComponent } from 'src/cm-core/classes/ui-fa-control-component';
import { PatReg } from 'src/cm-model/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

/** Component declarator for the Registration Other Names component */
@Component({
  standalone: false,
  selector: 'cm-rg-other-names',
  templateUrl: './other-names.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./other-names.component.scss'],
})
/** Export class for the Registration Other Names component */
export class RGOtherNamesComponent extends UiFaControlComponent implements OnInit {
  /** theForm is the responsive form group for the overall Form */
  @Input() theForm: UntypedFormGroup;
  /** theModel is the data model for the overall Form */
  @Input() theModel: PatReg;
  /** boolean variable to determine if the form has been submitted with validation errors */
  @Input() submittedInvalid: boolean;
  /** function code is the function code for this form.  It is used to determine inquiry mode. */
  @Input() functionCode: MidasFunctions;
  /** Used to determine inquiry mode. */
  @Input() isInquiry: boolean;
  /** PreviousPatientNameTemplate is the empty object type for the PreviousPatientName dictionary - required on all multiple dictionary searches */
  PreviousPatientNameTemplate = { PreviousPatientName: [''], DateNameEntered: '' };
  /** reusable class from utils */
  public onKeyPress = Utilities.onKeyPress;

  /**
   * Creates an instance of rgother names component.
   */
  constructor(protected uiControlComponentService?: UIControlComponentService) {
    super(uiControlComponentService);
  }

  /**
   * Initialization Function
   */
  ngOnInit() {}

  onUIControlValueChanged(fieldName, $event): void {
    this.theForm.get('PreviousPatientName').disable();
    this.onUIControlValueChange(fieldName, $event);
  }
}
