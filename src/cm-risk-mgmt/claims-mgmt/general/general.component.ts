import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { ClaimsManagementEvent } from 'src/cm-model/claims-mgmt';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ClaimsDictGridComponent } from '../grids/dict-grid.component';
import { ClaimsTextGridComponent } from '../grids/text-grid.component';
import { GeneralTestIds } from './general.testids';

/** Basic Info tab for the Claims Management form (Figma r2 consolidation).
 * Absorbs the legacy Basic Info + Suit Info + Case Summary (Abstract/Legal Status) + Closing tabs into a
 * single long-scrolling tab, organized under section headers (Event Overview, Location & Service Context,
 * Involved Parties, Suit Information [collapsible], Case Summary [collapsible], Closing Information
 * [collapsible]). The Suit Information legal grids render as HCM-style expandable accordion rows.
 */
@Component({
  standalone: true,
  selector: 'cm-claims-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, ClaimsDictGridComponent, ClaimsTextGridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ClaimsGeneralComponent extends MidasTabComponent<ClaimsManagementEvent> {
  readonly testIds: Readonly<Record<string, string>> = GeneralTestIds;

  /** Emits when the Date Entered field changes so the parent can auto-generate the claim number. */
  @Output() claimDateChanged = new EventEmitter<void>();

  /** Emits the array name when the user adds a grid row (parent builds the row). */
  @Output() addRow = new EventEmitter<string>();
  /** Emits the array name + index when the user removes a grid row (parent removes it). */
  @Output() removeRow = new EventEmitter<{ arrayName: string; index: number }>();
  /** Emits the array name + index when the user duplicates a grid row (parent clones it). */
  @Output() duplicateRow = new EventEmitter<{ arrayName: string; index: number }>();

  /** True in non-patient mode — Facility becomes mandatory (matches legacy SetMandatory(dicFacility, True)). */
  @Input() isNonPatient = false;
  /** Whether the claim Abstract comment is secure. */
  @Input() secureAbstract = false;
  /** Whether the Legal Status comment is secure (its own Secure Comment Maintenance entry). */
  @Input() secureLegalStatus = false;
  /** Secure-comment override permission. */
  @Input() secureOverride = false;

  /** Collapsible-section open/closed state. */
  suitOpen = true;
  caseSummaryOpen = true;
  closingOpen = true;

  constructor(protected modalService: BsModalService, protected uiControlComponentService: UIControlComponentService) {
    super(modalService, uiControlComponentService);
  }

  /** Notifies the parent that the claim entry date changed. */
  onClaimDateChange(): void {
    this.claimDateChanged.emit();
  }

  /** Casts a named control on the shared form to an UntypedFormArray for the accordion grids. */
  public getArray(name: string): UntypedFormArray {
    return this.theForm.get(name) as UntypedFormArray;
  }
}
