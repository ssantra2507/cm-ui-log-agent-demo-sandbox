import { Component, EventEmitter, Output, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';

import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Obstetrics, ObstetricsChild } from 'projects/cm-midas-api';
import { NewbornGridTestIds } from './newborn-grid.testids';

/**
 * Read-only newborn roll-up (legacy grdNewborns, forced read-only at OB.vb:1372 on EVERY load path — D-4).
 * Rows are created/edited ONLY in Neonatal; OB shows them and can traverse to one via the per-row action.
 * A plain PrimeNG p-table over the `Children` FormArray. Never editable; never mutates Obstetrics.Children.
 * Name (163px/60) and Pediatrician (228px/30) overflow → text-ellipsis + tooltip (CF-022).
 * The per-row action is a single "View Baby" button that traverses to the selected newborn's Neonatal record.
 */
@Component({
  standalone: false,
  selector: 'cm-obstetrics-newborn-grid',
  templateUrl: './newborn-grid.component.html',
  styleUrls: ['./newborn-grid.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class NewbornGridComponent extends MidasTabComponent<Obstetrics> {
  readonly testIds: Readonly<Record<string, string>> = NewbornGridTestIds;


  /** Add Newborn → Add-Baby → Neonatal flow (does NOT add a row here — D-4). */
  @Output() addNewborn = new EventEmitter<void>();
  /** View Baby → traverse to the selected newborn's Neonatal record, mode-matched (CF-026). */
  @Output() babySelected = new EventEmitter<ObstetricsChild>();

  constructor(protected override modalService: BsModalService) {
    super(modalService);
  }

  /** the read-only newborn rows as plain objects for the p-table. */
  public get rows(): ObstetricsChild[] {
    const fa = this.theForm?.get('Children') as UntypedFormArray;
    if (!fa) {
      return [];
    }
    return fa.controls.map((c) => (c as UntypedFormGroup).getRawValue() as ObstetricsChild);
  }

  public onAddNewborn(): void {
    this.addNewborn.emit();
  }

  /** View Baby → traverse to the selected newborn's Neonatal record (mode-matched, CF-026). */
  public onViewBaby(row: ObstetricsChild): void {
    this.babySelected.emit(row);
  }
}
