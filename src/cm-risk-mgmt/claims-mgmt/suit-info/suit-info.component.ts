/* File not used or referenced anywhere Can be removed, residual from consolidation
Marked for deletion */
import { Component, EventEmitter, Output, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormArray } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { ClaimsManagementEvent } from 'src/cm-model/claims-mgmt';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { SuitInfoTestIds } from './suit-info.testids';

/** Suit Info tab for the Claims Management form — suit filed/served dates plus the plaintiff/hospital
 * attorney, allegation, trial and deposition grids. Re-emits add/remove row events to the parent, which
 * owns the unified row-builder switch and hydrate logic across all tabs.
 */
@Component({
  standalone: false,
  selector: 'cm-claims-suit-info',
  templateUrl: './suit-info.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./suit-info.component.scss'],
})
export class ClaimsSuitInfoComponent extends MidasTabComponent<ClaimsManagementEvent> {
  readonly testIds: Readonly<Record<string, string>> = SuitInfoTestIds;

  /** Emits the array name when the user adds a grid row (parent builds the row). */
  @Output() addRow = new EventEmitter<string>();
  /** Emits the array name + index when the user removes a grid row (parent removes it). */
  @Output() removeRow = new EventEmitter<{ arrayName: string; index: number }>();

  constructor(protected modalService: BsModalService, protected uiControlComponentService: UIControlComponentService) {
    super(modalService, uiControlComponentService);
  }

  /** Casts a named control on the shared form to an UntypedFormArray for the grids. */
  public getArray(name: string): UntypedFormArray {
    return this.theForm.get(name) as UntypedFormArray;
  }
}
