import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, Input } from '@angular/core';
import { UntypedFormControl } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { QMService, Surgery } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';

@Component({
  selector: 'cm-surgery-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SurgeryGeneralComponent extends MidasTabComponent<Surgery> implements AfterViewInit {
  /** Surgical Procedures grid template. */
  @Input() surgProcedureTemplate;
  /** Encounter Proceudres grid template. */
  @Input() encProcedureTemplate;
  /** Surgery Procedures Data Dictionary */
  @Input() surgProcDataDict: DictLookupAndLookupResults;
  /* Encounter Procedures Data Dictionary*/
  @Input() encProcDataDict: DictLookupAndLookupResults;

  constructor(modalService: BsModalService, private cdRef: ChangeDetectorRef, private qmApiService: QMService) {
    super(modalService);
    this.initialNumOfRows.set('Procedures', 3);
  }

  ngAfterViewInit(): void {
    this.cdRef.detectChanges();
  }
  /** Method to auto populate the Specialty field based on the Surgeon selected
   * and the Site Parameter 'SURG-DEFAULT SPECIALTY FROM PHYS' set to 'Y'
   */
  public getSurgeonSpeciality(): void {
    const surgeon = this.theForm.get('Surgeon') as UntypedFormControl;
    const surgSpeciality = this.theForm.get('Specialty') as UntypedFormControl;
    if (surgeon?.value) {
      this.qmApiService.getSurgeonSpecialty(surgeon?.value?.OID).subscribe((response) => {
        if (response) {
          surgSpeciality?.setValue({ OID: response?.OID, Code: response?.Code, Name: response?.Name });
        }
      });
    }
  }
  /** Method to populate the NHSN value on the Surgery Procedures grid */
  public getSurgeryNNIS(): void {
    const surgElapsedTime = this.theForm.get('SurgTime')?.value;
    const procOID = this.theForm.get('Procedure')?.value?.OID;
    const patStatusOID = this.theForm.get('Status')?.value?.OID;
    const surgClassOID = this.theForm.get('SurgClass')?.value?.OID;
    const anesRiskOID = this.theForm.get('AnesRisk')?.value?.OID;
    const nhsn = this.theForm.get('NnisRiskFactor');
    if (surgElapsedTime && procOID && patStatusOID && surgClassOID && anesRiskOID) {
      this.qmApiService
        .getSurgeryNNIS(surgElapsedTime, procOID, anesRiskOID, surgClassOID, patStatusOID, true)
        .subscribe((response) => {
          if (response) {
            nhsn?.setValue(response);
          }
        });
    }
  }
}
