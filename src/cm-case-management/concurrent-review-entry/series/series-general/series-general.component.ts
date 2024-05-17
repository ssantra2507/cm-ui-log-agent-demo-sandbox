import { Component, Input, OnDestroy } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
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

  constructor(private hcmService: HCMService) {
    this.isTabDevice = isIOSDevice();
  }

  protected onUIControlValueChange($event): void {
    if ($event?.OID === 0) {
      this.theForm?.get('LOSGeometric').setValue(null);
      this.theForm?.get('LOS').setValue(null);
    } else {
      this.hcmSub = this.hcmService?.getHCMEntryDRGLOS($event?.OID).subscribe((value) => {
        this.theForm?.get('LOSGeometric').setValue(value?.GeometricLengthOfStay);
        this.theForm?.get('LOS').setValue(value?.AverageLengthOfStay);
      });
    }
  }

  ngOnDestroy() {
    if (this.hcmSub) {
      this.hcmSub.unsubscribe();
    }
  }
}
