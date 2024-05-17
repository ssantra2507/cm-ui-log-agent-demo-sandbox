import { Component, Input, OnDestroy} from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { HCMService } from 'projects/cm-midas-api';
import { Subscription } from 'rxjs';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-series-general',
  standalone: true,
  imports: [CmCoreModule, TooltipModule],
  templateUrl: './series-general.component.html',
  styleUrl: './series-general.component.scss',
})
export class SeriesGeneralComponent implements OnDestroy {
  @Input() theForm: FormGroup;
  @Input() multiSelect;
  @Input() isInquiry: boolean;
  public isTabDevice: boolean;
  public tooltipVar: boolean;
  private hcmSub: Subscription;
  public maxlength: Number = 600;
  constructor(private hcmService: HCMService) {
    this.isTabDevice = isIOSDevice();
  }

  protected onUIControlValueChange($event): void {
    if ($event?.OID) {
      this.hcmSub = this.hcmService?.getHCMEntryDRGLOS($event?.OID).subscribe((value) => {
        this.theForm?.get('LOSGeometric').setValue(value?.GeometricLengthOfStay);
        this.theForm?.get('LOS').setValue(value?.AverageLengthOfStay);
      });
    } else {
      this.theForm?.get('LOSGeometric').setValue(null);
      this.theForm?.get('LOS').setValue(null);
    }
  }

  ngOnDestroy() {
    if (this.hcmSub) {
      this.hcmSub.unsubscribe();
    }
  }
  public validationError(validate: AbstractControl): string | boolean {
    return Utilities?.validationError(validate);
  }
}
