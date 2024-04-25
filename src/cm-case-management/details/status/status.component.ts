import { CUSTOM_ELEMENTS_SCHEMA, Component, OnInit, ViewEncapsulation } from '@angular/core';
import { AbstractControl, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CommonModule } from '@angular/common';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from '../../../cm-core/cm-core.module';

@Component({
    selector: 'cm-app-status',
    standalone: true,
    templateUrl: './status.component.html',
    styleUrl: './status.component.scss',
    encapsulation: ViewEncapsulation.None,
    imports: [CmCoreModule,TooltipModule,ReactiveFormsModule,CommonModule],
    schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class StatusComponent implements OnInit {
  pending: boolean = false;
  Complete: boolean = false;
  public theDetails = this.getReactiveForm();
  maxlength: Number;

  constructor(public  fb: FormBuilder, public customValidators: CMValidators) {}

  ngOnInit()
  {
    this.maxlength = 600;
  }
  public getReactiveForm(): FormGroup {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.fb.group({
      pendingreason: new FormControl('', {
        validators: [this.customValidators.noInvalidCacheCharacters(), Validators.required],
      }),
    });
  }
  Onstatechange(status: boolean) {
    if (status) {
      this.pending = true;
      this.Complete = false;
    } else {
      this.Complete = true;
      this.pending = false;
    }
  }
  public validationError(validate: AbstractControl): string | boolean {
    return Utilities.validationError(validate);
  }
}
