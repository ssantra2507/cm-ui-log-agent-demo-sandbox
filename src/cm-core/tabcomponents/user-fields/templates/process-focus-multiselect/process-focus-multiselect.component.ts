import { Component } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { EpisodeLUResultsEpisode } from 'projects/cm-midas-api';
import { ProcesslookupComponent } from 'src/cm-core/modal/processlookup/processlookup.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FormlyBaseComponent } from '../formly-base.component';

/** Row shape written to the FormArray — matches cm-dictionarymultr's convention
 *  (Name holds the DictTerm, NameName is the display string) so the existing
 *  readValue() helper in focus-report-options.service.ts reads it for free. */
interface ProcessFocusRow {
  Name: { OID: number; Name: string; Code: string };
  NameName: string;
}

/** Multi-select picker for Process Focus entries (legacy Focus ID grid, Process focus type).
 *  Shows the currently picked entries as a chip list; the search icon opens
 *  cm-core-processlookup (ProcesslookupComponent) in its multi-select mode — the same dialog
 *  and API (FocusService.getProcessFocusLookup) used elsewhere in the app to browse a Focus
 *  study's entries — rather than duplicating that search UI here. */
@Component({
  standalone: false,
  selector: 'cm-formly-process-focus-multiselect',
  templateUrl: './process-focus-multiselect.component.html',
})
export class ProcessFocusMultiselectComponent extends FormlyBaseComponent {
  private lookupRef: BsModalRef<ProcesslookupComponent>;

  constructor(private modalService: BsModalService) {
    super();
  }

  get rows(): ProcessFocusRow[] {
    return (this.formControl.value as ProcessFocusRow[]) ?? [];
  }

  private getFocusOID(): number {
    return this.fieldData?.getFocusOID?.() ?? 0;
  }

  openLookup(): void {
    const focusOID = this.getFocusOID();
    if (!focusOID) return;
    const modalOptions = Utilities.getModalOptions<ProcesslookupComponent>(
      {
        functioncode: 'FPRI',
        focusDefn: { OID: focusOID, Name: '', Code: '' },
        multiSelect: true,
      },
      'patient-lookup-modal'
    );
    this.lookupRef = this.modalService.show(ProcesslookupComponent, modalOptions);
    this.subSink.sink = this.lookupRef.content.multiSelectDone.subscribe((picked: EpisodeLUResultsEpisode[]) => {
      this.addRows(picked);
    });
  }

  private addRows(picked: EpisodeLUResultsEpisode[]): void {
    const existing = this.rows;
    const seen = new Set(existing.map((r) => r.Name.OID));
    const added: ProcessFocusRow[] = picked
      .filter((p) => p.OID != null && !seen.has(p.OID))
      .map((p) => {
        // Results columns are ID, Focus Date, Comp, Last Updated By (per cm-core-processlookup) —
        // show "Focus Date - ID" to match the legacy Focus ID grid's combined display.
        const label = [p.Fields?.[1], p.Fields?.[0]].filter((v) => !!v).join(' - ');
        return { Name: { OID: p.OID ?? 0, Name: label, Code: '' }, NameName: label };
      });
    if (!added.length) return;
    this.formControl.setValue([...existing, ...added]);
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
