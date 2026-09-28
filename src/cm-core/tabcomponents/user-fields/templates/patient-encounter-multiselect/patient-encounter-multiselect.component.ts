import { Component } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { PatLUResultsPatient } from 'projects/cm-midas-api';
import { EncounterMultiSelectRow, PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { FormlyBaseComponent } from '../formly-base.component';

/** Row shape written to the FormArray — matches cm-dictionarymultr's convention
 *  (Name holds the DictTerm, NameName is the display string) so the existing
 *  readValue() helper in focus-report-options.service.ts reads it for free. */
interface PatientEncounterRow {
  Name: { OID: number; Name: string; Code: string };
  NameName: string;
}

/** Multi-select picker for the Encounter/Patient Entry-report fields (legacy FocusRptOptions.vb
 *  Encounter ID / Patient fields). Reuses the app's existing PatientlookupComponent (the same
 *  "Patient lookup" modal the Encounter/Patient formly field type already opens for single
 *  selection) in its multi-select mode, rather than the generic dictionary lookup — mirrors
 *  ProcessFocusMultiselectComponent's relationship to ProcesslookupComponent. */
@Component({
  standalone: false,
  selector: 'cm-formly-patient-encounter-multiselect',
  templateUrl: './patient-encounter-multiselect.component.html',
  styles: [
    `
      .input-group {
        flex-wrap: nowrap !important;
        position: relative;
      }
      .row-input {
        padding-right: 2.75rem;
      }
      /* Icons sit inside the input's right edge (like cm-dictionary) at the same spot on every
         row, so the search icon lines up whether or not the row has an x. */
      .row-icons {
        position: absolute;
        top: 50%;
        right: 0.625rem;
        transform: translateY(-50%);
        display: flex;
        align-items: center;
        gap: 0.5rem;
        z-index: 5;
      }
      .row-icons .form-icon {
        position: static;
        float: none;
        right: auto;
      }
      /* Global .form-icon.fa-times only shows on focus-within; a picked entry is read-only,
         so keep its remove (x) visible to let the user unselect it at any time. */
      .row-icons .form-icon.fa-times.remove-row:not([hidden]) {
        display: inline-block;
      }
    `,
  ],
})
export class PatientEncounterMultiselectComponent extends FormlyBaseComponent {
  private lookupRef: BsModalRef<PatientlookupComponent>;

  constructor(private modalService: BsModalService) {
    super();
  }

  get rows(): PatientEncounterRow[] {
    return (this.formControl.value as PatientEncounterRow[]) ?? [];
  }

  private isEncounter(): boolean {
    return this.fieldData?.lookupType === 'Encounter';
  }

  /** Opens cm-core-patientlookup. With `replaceIndex` (search icon on a picked row) the picked
   *  entries replace that row in place; without it (the blank bottom row) they are appended. */
  openLookup(replaceIndex?: number): void {
    const isEncounter = this.isEncounter();
    const cmFunction: CMFunction = {
      FunctionCode: 'CMDL',
      ClickAction: 'reportEncounterLookup',
      DisplayName: isEncounter ? 'Encounter' : 'Patient',
      LookupOptions: {
        FormLevel: isEncounter ? 'Encounter' : 'Patient',
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
      },
    };
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>(
      { cmFunction, multiSelect: true },
      'patient-lookup-modal'
    );
    this.lookupRef = this.modalService.show(PatientlookupComponent, modalOptions);
    this.subSink.sink = this.lookupRef.content.multiSelectDone.subscribe(
      (picked: PatLUResultsPatient[] | EncounterMultiSelectRow[]) => {
        this.addRows(picked, replaceIndex);
      }
    );
  }

  private addRows(picked: (PatLUResultsPatient | EncounterMultiSelectRow)[], replaceIndex?: number): void {
    const replacing = replaceIndex != null && replaceIndex >= 0 && replaceIndex < this.rows.length;
    const existing = replacing ? this.rows.filter((_, i) => i !== replaceIndex) : this.rows;
    const seen = new Set(existing.map((r) => r.Name.OID));
    const isEncounter = this.isEncounter();
    const added: PatientEncounterRow[] = picked
      .filter((p) => p.OID != null && !seen.has(p.OID))
      .map((p) => {
        // "Date - Name": Start Date - owning Patient's name for encounters (encounters have no
        // name of their own — PatientlookupComponent stamps this on before emitting), Birth Date
        // - Name for patients.
        const label = isEncounter
          ? [(p as EncounterMultiSelectRow).StartDate, (p as EncounterMultiSelectRow).PatientName]
              .filter((v) => !!v)
              .join(' - ')
          : [(p as PatLUResultsPatient).BirthDate, (p as PatLUResultsPatient).Name].filter((v) => !!v).join(' - ');
        return { Name: { OID: p.OID ?? 0, Name: label, Code: '' }, NameName: label };
      });
    // Nothing new (e.g. the same entry re-picked) — leave the row as it was.
    if (!added.length) return;
    const next = replacing
      ? [...existing.slice(0, replaceIndex), ...added, ...existing.slice(replaceIndex)]
      : [...existing, ...added];
    this.formControl.setValue(next);
    this.formControl.markAsDirty();
    this.onChange();
  }

  removeRow(index: number): void {
    const next = this.rows.filter((_, i) => i !== index);
    this.formControl.setValue(next);
    this.formControl.markAsDirty();
    this.onChange();
  }
}
