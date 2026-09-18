import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { DisplayJobsLicenseRow, parseLicenseBlob } from '../display-jobs.model';

/**
 * License Information (D-1).
 *
 * Legacy shows this as the third tab of `JobStatus` — a read-only `WordProcessTextBoxNew` (`wpLicense`)
 * holding one column-aligned text blob that `DisplayJobsGetLicenseInfo` composes server-side. The target
 * moves it out of the tab strip into this dialog, because it is reference information consulted
 * occasionally, not a monitoring surface that belongs beside the two live grids.
 *
 * The blob arrives **unparsed** and is split into Description/Value rows here, in the layer that shows
 * it (`parseLicenseBlob`, see `display-jobs.model.ts` for why the split is value-first). The raw text is
 * kept and shown verbatim below the table for exactly the case the parse cannot cover: a licence line
 * whose columns are not separated by a run of two or more spaces would otherwise land in one cell and
 * be indistinguishable from a genuinely value-less line. Nothing is ever dropped.
 */
@Component({
  selector: 'cm-display-jobs-license-info-modal',
  templateUrl: './license-info-modal.component.html',
  styleUrls: ['./license-info-modal.component.scss'],
  standalone: true,
  imports: [CommonModule, AlloyFormsModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class LicenseInfoModalComponent extends CleanUpComponent implements OnInit {
  /** The server's raw blob, CRLFs intact. Set through `initialState`. */
  public licenseBlob = '';

  public rows: DisplayJobsLicenseRow[] = [];

  /** Toggles the raw-blob panel. Collapsed by default — the table is the readable form. */
  public showRaw = false;

  constructor(public modalRef: BsModalRef) {
    super();
  }

  ngOnInit(): void {
    this.rows = parseLicenseBlob(this.licenseBlob);
  }

  public toggleRaw(): void {
    this.showRaw = !this.showRaw;
  }

  public close(): void {
    this.modalRef.hide();
  }
}
