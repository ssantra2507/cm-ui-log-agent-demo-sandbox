import { Component, EventEmitter, Output, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';

import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Surgery } from 'projects/cm-midas-api';
import { TimesTabTestIds } from './times-tab.testids';

/**
 * Surgery Times tab (legacy tpTimes) — three timing triples (Patient In/Out, Anesthesia Start/Stop,
 * Surgery Start/Stop), each with a read-only, PERSISTED Elapsed value.
 *
 * The three Elapsed controls are `readonly` (never `disabled` — a disabled control nothing setValue's
 * is the legacy-roundtrip §1 defect). They are computed AND persisted (AnesTime / PatientTimeTotal /
 * SurgTime on ServerClasses.Surgery), so the parent writes them via setValue in response to
 * `timeChanged` (CF-018 / D-11); this tab only surfaces the controls and relays the change event.
 *
 * SurgTime is additionally the first NNIS argument, so the parent re-scores NNIS on the same event.
 */
@Component({
  standalone: false,
  selector: 'cm-surgery-times-tab',
  templateUrl: './times-tab.component.html',
  styleUrls: ['./times-tab.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class TimesTabComponent extends MidasTabComponent<Surgery> {
  readonly testIds: Readonly<Record<string, string>> = TimesTabTestIds;


  /** a time field changed — the parent recomputes the elapsed values and re-scores NNIS. */
  @Output() timeChanged = new EventEmitter<void>();

  constructor(protected override modalService: BsModalService) {
    super(modalService);
  }

  public onTimeChanged(): void {
    this.timeChanged.emit();
  }
}
