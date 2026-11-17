import { Component, ElementRef, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { EpisodeLUResultsEpisode } from 'projects/cm-midas-api';
import { ProcesslookupComponent } from 'src/cm-core/modal/processlookup/processlookup.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FocusService } from 'src/cm-services/core/focus.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FocusReportOptionsService } from 'src/cm-reporting/focus-report-options/focus-report-options.service';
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
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./process-focus-multiselect.component.scss'],
})
export class ProcessFocusMultiselectComponent extends FormlyBaseComponent {
  private lookupRef: BsModalRef<ProcesslookupComponent>;
  /** Blank row's input, cleared after a typed entry resolves. */
  @ViewChild('newInput') private newInputRef?: ElementRef<HTMLInputElement>;
  /** Shows the blank row's clear (x) button while it has typed text. */
  newInputHasValue = false;

  constructor(
    private modalService: BsModalService,
    private focusService: FocusService,
    private toastService: ToastNotificationService,
    private focusOptionsService: FocusReportOptionsService
  ) {
    super();
  }

  get rows(): ProcessFocusRow[] {
    return (this.formControl.value as ProcessFocusRow[]) ?? [];
  }

  private getFocusOID(): number {
    return this.fieldData?.getFocusOID?.() ?? 0;
  }

  private getFocusName(): string {
    return this.fieldData?.getFocusName?.() ?? '';
  }

  /** Opens cm-core-processlookup. With `replaceIndex` (search icon on a picked row) the picked
   *  entries replace that row in place; without it (the blank bottom row) they are appended. */
  openLookup(replaceIndex?: number): void {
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
      this.addRows(picked, replaceIndex);
    });
  }

  private addRows(picked: EpisodeLUResultsEpisode[], replaceIndex?: number): void {
    const existing = this.existingRows(replaceIndex);
    const seen = new Set(existing.map((r) => r.Name.OID));
    const added: ProcessFocusRow[] = picked
      .filter((p) => p.OID != null && !seen.has(p.OID))
      .map((p) => {
        // Results columns are ID, Focus Date, Comp, Last Updated By (per cm-core-processlookup) —
        // show "Focus Date - ID" to match the legacy Focus ID grid's combined display.
        const label = [p.Fields?.[1], p.Fields?.[0]].filter((v) => !!v).join(' - ');
        return { Name: { OID: p.OID ?? 0, Name: label, Code: '' }, NameName: label };
      });
    if (!added.length) {
      this.reportDuplicate(picked, existing);
      return;
    }
    this.insertRows(added, replaceIndex);
  }

  /** Legacy's ProcessDuplicate (FocusRptOptions.vb:7091-7111) — GetProcessEpisode checks every
   *  pick (typed or from the lookup modal) against the grid's other rows and shows "Focus -
   *  <name> is a duplicate" rather than silently dropping it. addRows() already deduped
   *  silently; this surfaces the message legacy shows instead of leaving the user guessing why
   *  nothing happened. */
  private reportDuplicate(picked: EpisodeLUResultsEpisode[], existing: ProcessFocusRow[]): void {
    const duplicate = picked.find((p) => p.OID != null && existing.some((r) => r.Name.OID === p.OID));
    if (!duplicate) return;
    const dupRow = existing.find((r) => r.Name.OID === duplicate.OID);
    this.toastService.ErrorToast(`Focus - ${dupRow?.NameName ?? ''} is a duplicate`);
  }

  removeRow(index: number): void {
    const next = this.rows.filter((_, i) => i !== index);
    this.formControl.setValue(next);
    this.formControl.markAsDirty();
    this.onChange();
  }

  /** Resolves a typed Focus ID via the same lookup API/search the modal uses, then adds it
   *  through addRows() so it's labeled the same way as a lookup pick. No match = legacy's
   *  Process-specific "Focus ID - <id> does not exist in <FocusName> process." message
   *  (ProcessFocusEpisodeLookup.vb:2631, FindItemWithID — the FocusOID>0 branch, since Focus is
   *  mandatory before this field is reachable), then revert the input back to its real value. */
  commitTypedEntry(rawValue: string, replaceIndex?: number, inputEl?: HTMLInputElement): void {
    const focusId = rawValue?.trim();
    if (!focusId) return;
    const focusOID = this.getFocusOID();
    if (!focusOID) return;
    this.subSink.sink = this.focusService.getProcessFocusLookup({ FocusOID: focusOID, FocusID: focusId }).subscribe({
      next: (response) => {
        // Confirm an exact ID match before adding a row.
        const matched = (response?.Episodes ?? []).filter((e) => e.Fields?.[0] === focusId);
        if (!matched.length) {
          this.toastService.ErrorToast(
            this.focusOptionsService.processFocusIdNotFoundMessage(focusId, this.getFocusName())
          );
          this.revertRowInput(replaceIndex, inputEl);
          return;
        }
        this.addRows(matched, replaceIndex);
        this.resetNewInput(replaceIndex);
      },
      error: () => {
        this.toastService.ErrorToast(
          this.focusOptionsService.processFocusIdNotFoundMessage(focusId, this.getFocusName())
        );
        this.revertRowInput(replaceIndex, inputEl);
      },
    });
  }

  /** Resets an existing row's displayed text back to its real value after a failed typed resolve. */
  private revertRowInput(replaceIndex?: number, inputEl?: HTMLInputElement): void {
    if (replaceIndex == null || !inputEl) return;
    inputEl.value = this.rows[replaceIndex]?.NameName ?? '';
  }

  private existingRows(replaceIndex?: number): ProcessFocusRow[] {
    const replacing = replaceIndex != null && replaceIndex >= 0 && replaceIndex < this.rows.length;
    return replacing ? this.rows.filter((_, i) => i !== replaceIndex) : this.rows;
  }

  private insertRows(added: ProcessFocusRow[], replaceIndex?: number): void {
    // Nothing new (e.g. the same entry re-picked) — leave the row as it was.
    if (!added.length) return;
    const existing = this.existingRows(replaceIndex);
    const replacing = replaceIndex != null && replaceIndex >= 0 && replaceIndex < this.rows.length;
    const next = replacing
      ? [...existing.slice(0, replaceIndex), ...added, ...existing.slice(replaceIndex)]
      : [...existing, ...added];
    this.formControl.setValue(next);
    this.formControl.markAsDirty();
    this.onChange();
  }

  /** Clears the blank row's input after a successful add. */
  private resetNewInput(replaceIndex?: number): void {
    if (replaceIndex != null || !this.newInputRef) return;
    this.newInputRef.nativeElement.value = '';
    this.newInputHasValue = false;
  }

  /** Clears the blank row's input via its x button. */
  clearNewInput(): void {
    if (!this.newInputRef) return;
    this.newInputRef.nativeElement.value = '';
    this.newInputHasValue = false;
  }
}
