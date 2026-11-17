import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DisplayJobsLicenseRow, parseLicenseBlob } from '../display-jobs.model';
import { LicenseInfoModalTestIds } from './license-info-modal.testids';

/**
 * License Information (D-1).
 *
 * Legacy shows this as the third tab of `JobStatus` — a read-only `WordProcessTextBoxNew` (`wpLicense`)
 * holding one column-aligned text blob that `DisplayJobsGetLicenseInfo` composes server-side. The target
 * moves it out of the tab strip into this dialog, because it is reference information consulted
 * occasionally, not a monitoring surface that belongs beside the two live grids.
 *
 * The blob arrives **unparsed** and is split into Description/Value rows here, in the layer that shows
 * it (`parseLicenseBlob`, see `display-jobs.model.ts` for why the split is value-first). The first
 * line (`Local view of license use.`) has no value column, so it reads as the grid's caption rather
 * than as a data row — matching the design.
 */
@Component({
  selector: 'cm-display-jobs-license-info-modal',
  templateUrl: './license-info-modal.component.html',
  styleUrls: ['./license-info-modal.component.scss'],
  standalone: true,
  // CmCoreModule is what supplies `appDraggable`, used on the modal header below. Without it the
  // attribute matches nothing and is silently ignored — no build error, the dialog just isn't draggable.
  // Its sibling send-message-modal already imports it; this one did not.
  imports: [CommonModule, AlloyFormsModule, CmCoreModule, TableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class LicenseInfoModalComponent extends CleanUpComponent implements OnInit {
  /** The server's raw blob, CRLFs intact. Set through `initialState`. */
  public licenseBlob = '';

  public rows: DisplayJobsLicenseRow[] = [];

  /** The value-less first line of the blob, shown as the grid's caption rather than as a data row. */
  public captionText = '';

  protected readonly testIds: Readonly<Record<string, string>> = LicenseInfoModalTestIds;

  constructor(public modalRef: BsModalRef) {
    super();
  }

  ngOnInit(): void {
    const [first, ...rest] = parseLicenseBlob(this.licenseBlob);

    if (first && !first.value) {
      this.captionText = first.description;
      this.rows = rest;
    } else {
      this.rows = first ? [first, ...rest] : [];
    }
  }

  public close(): void {
    this.modalRef.hide();
  }
}
