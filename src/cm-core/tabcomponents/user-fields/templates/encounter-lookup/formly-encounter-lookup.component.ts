import { Component, inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PatientService } from 'src/cm-services/core/patient.service';
import { filter, skip, take, takeUntil } from 'rxjs';
import { FormlyBaseComponent } from '../formly-base.component';

/** Formly wrapper that opens the patient/encounter lookup modal and binds the result to formControl */
@Component({
  standalone: false,
  selector: 'formly-field-encounter-lookup',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <cm-dictionary
      [IsDocUtilityScreen]="true"
      (click)="openLookup()"
      [valueNamePatient]="displayName"
      [formControl]="formControl"
      [fieldLabelText]="props.label || to.label"
    ></cm-dictionary>
  `,
})
export class FormlyEncounterLookupComponent extends FormlyBaseComponent implements OnInit {
  private modalService = inject(BsModalService);
  private patientService = inject(PatientService);

  displayName = '';

  ngOnInit(): void {
    // Restore display name if model already has a value (e.g. after navigation back)
    const val = this.formControl.value;
    if (val?.Name) {
      this.displayName = val.Name;
    }
  }

  openLookup(): void {
    const isEncounter = (this.props.lookupType || this.to.lookupType || 'Encounter') !== 'Patient';
    const cmFunction: CMFunction = {
      FunctionCode: 'CMDL' as MidasFunctions,
      ClickAction: 'reportEncounterLookup',
      DisplayName: isEncounter ? 'Encounter' : 'Patient',
      LookupOptions: {
        FormLevel: isEncounter ? 'Encounter' : 'Patient',
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
      },
    };

    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
    this.modalService.show(PatientlookupComponent, modalOptions);

    this.patientService.patientLookupDetails
      .pipe(
        skip(1),
        filter((d) => !!(d?.OID || d?.Name)),
        takeUntil(this.modalService.onHidden),
        take(1)
      )
      .subscribe((details) => {
        this.displayName = details.Name || '';
        // Standard-report M engine requires the full patient context (PatientOID, EncounterOID, and EpisodeOID)
        //  in Report_ChosenPatient; without it, MUMPS reports such as ACCESS LOG never terminate._
        this.formControl.setValue({
          OID: details.OID,
          Name: details.Name,
          Code: '',
          _chosenPatient: {
            PatientOID: details.OID ?? 0,
            EncounterOID: details.SelectedEncounter?.OID ?? 0,
            EpisodeOID: details.SelectedEpisodeOID ?? 0,
            IsNonPatient: false,
            NonPatientName: '',
            SubOIDs: [],
          },
        });
        this.formControl.markAsDirty();
      });
  }
}
