import { ChangeDetectorRef, Component, Input, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import _find from 'lodash/find';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { DictLookupResults } from 'projects/cm-midas-api';
import { EncounterService } from 'src/cm-services/public-api';
import { EncounterModel } from '../../classes/encounter-model';
import { SeverityTestIds } from './severity.testids';

/** component declaration for discharge severity */
@Component({
  standalone: false,
  selector: 'cm-encounter-discharge-severity',
  templateUrl: './severity.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./severity.component.scss'],
})

/** class definition for the Severity Component which contains all functionality for the Severity tab on the Discharge Event Form */
export class DischargeSeverityComponent extends MidasTabComponent<EncounterModel> implements OnInit, OnDestroy {
  readonly testIds: Readonly<Record<string, string>> = SeverityTestIds;


  /** tracks the current DRG OID value */
  @Input() currentDRGOID;
  /** APRMDC data object to be used in the dictionary controls */
  @Input() APRMDC: DictLookupResults;

  /** Construct Current Instance
   * @param modalService is the service that manages modal pop-ups
   * @param cdRef - ChangeDetectorRef, provides change detection functionality
   */
  constructor(
    protected modalService: BsModalService,
    private cdRef: ChangeDetectorRef,
    private encounterService: EncounterService
  ) {
    super(modalService);
  }

  /** Initialization routine for the Referrals tab class */
  ngOnInit() {}

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {
    super.ngOnDestroy();
  }

  /** Updates mdc */
  updateMDC() {
    if (this.currentDRGOID === undefined) {
      return;
    }
    let DRGOID;
    if (
      this.theForm &&
      this.theForm.get('APRDRG') &&
      this.theForm.get('APRDRG').value &&
      (this.theForm.get('APRDRG').value.OID || this.theForm.get('APRDRG').value.OID === 0)
    ) {
      DRGOID = this.theForm.get('APRDRG').value.OID;
    }
    if ((DRGOID || DRGOID === 0) && this.currentDRGOID === undefined) {
      this.currentDRGOID = DRGOID;
    } else if (
      DRGOID ||
      (DRGOID === 0 && (this.currentDRGOID || this.currentDRGOID === 0) && this.currentDRGOID !== DRGOID)
    ) {
      this.currentDRGOID = DRGOID;
      this.subSink.sink = this.encounterService.getMDCValue(DRGOID).subscribe(
        (response) => {
          if (response) {
            const dictCode = response.split(' ')[0];
            const oldDict = _find(this.APRMDC.Results?.Dict, { Code: dictCode });
            const oldProcedure = this.theForm.get('APRMDC').value;
            if (oldProcedure.Name === `${oldDict?.Code} ${oldDict?.Description}`) {
              return;
            }
            this.theForm
              .get('APRMDC')
              .setValue({ OID: oldDict?.OID, Code: oldDict?.Code, Name: `${oldDict?.Code} ${oldDict?.Description}` });
          } else {
            this.theForm.get('APRMDC').setValue('');
          }
        },
        (err) => console.log(err)
      );
    }
  }
}
