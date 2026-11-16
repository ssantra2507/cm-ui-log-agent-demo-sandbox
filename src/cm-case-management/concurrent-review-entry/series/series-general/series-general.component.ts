import { Component, Input, OnDestroy, AfterViewInit, ChangeDetectionStrategy, ViewChildren, QueryList } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { HCMService } from 'projects/cm-midas-api';
import { Subscription } from 'rxjs';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { PatientService } from 'src/cm-services/public-api';
import { Patient } from 'src/cm-model/patient';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DictionaryMultRComponent } from 'src/cm-core/controls/dictionarymultr/dictionarymultr.component';

@Component({
  selector: 'cm-app-series-general',
  standalone: true,
  imports: [CmCoreModule, TooltipModule],
  templateUrl: './series-general.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './series-general.component.scss',
})
export class SeriesGeneralComponent implements OnDestroy, AfterViewInit {
  @Input() theForm: FormGroup;
  @Input() multiSelect;
  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
  public isTabDevice: boolean;
  public tooltipVar: boolean;
  private hcmSub: Subscription;
  public maxlength: Number = 600;
  protected encounterOID: number;
  private patientData: Patient;

  @ViewChildren(DictionaryMultRComponent) dictMultrComponents: QueryList<DictionaryMultRComponent>;

  constructor(
    private hcmService: HCMService,
    private patientService: PatientService,
    private uiControlComponentService?: UIControlComponentService
  ) {
    this.isTabDevice = isIOSDevice();
    this.patientData = this.patientService.getPatient();
    this.encounterOID = this.patientData?.Info?.EncounterOID;
  }

  ngAfterViewInit(): void {
    if (this.uiControlComponentService) {
      this.dictMultrComponents.forEach((uiComponent) => {
        this.uiControlComponentService?.addUIControlNameToList(uiComponent?.fgName);
      });
    }
  }

  public onUIControlValueChange(uiControlName: string, uiControlValue: unknown): void {
    this.uiControlComponentService?.onUIControlValueChange(uiControlName, uiControlValue);
  }

  protected onDRGValueChange($event): void {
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
