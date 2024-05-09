import { CUSTOM_ELEMENTS_SCHEMA, Component, Input, ViewEncapsulation } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-general-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './general-tab.component.html',
  styleUrl: './general-tab.component.scss'
})
export class GeneralTabComponent {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() multiSelect;
  @Input() disableFields;

  public validationError(validate: AbstractControl): string | boolean {
    return Utilities.validationError(validate);
  }
}
