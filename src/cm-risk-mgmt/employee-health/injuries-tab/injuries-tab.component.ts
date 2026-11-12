import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { EmployeeHealthEvent } from 'src/cm-model/employee-health';
import { EmployeeHealthService } from 'src/cm-services/risk-mgmt/employee-health.service';
import { buildEmployeeHealthRow } from '../employee-health-row-builders';
import { EhExpandableGridComponent } from '../expandable-grid/eh-expandable-grid.component';
import { InjuriesTabTestIds } from './injuries-tab.testids';

/** Injuries tab: single expandable grid. */
@Component({
  selector: 'cm-eh-injuries-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule, EhExpandableGridComponent, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './injuries-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./injuries-tab.component.scss'],
})
export class InjuriesTabComponent extends MidasTabPushComponent<EmployeeHealthEvent> {
  readonly testIds: Readonly<Record<string, string>> = InjuriesTabTestIds;

  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;
  @Input() secureComments: boolean;
  @Input() secureOverride: boolean;
  /** True while this tab is the active pill. Passed straight through to the Injuries grid, which owns
   *  the auto-re-expand-on-arrival behavior itself. */
  @Input() tabIsSelected = false;

  /** Expand state for the single outer chevron-collapsible card (Figma shows it expanded by default) —
   *  mirrors medical-tab's sectionExpanded/toggleSection, the outer section-name/title layer this tab
   *  was missing per Figma ("Injury / illness events" wrapping the "Injury" grid). */
  public sectionExpanded: Record<'injuryIllnessEvents', boolean> = {
    injuryIllnessEvents: true,
  };

  public toggleSection(section: keyof InjuriesTabComponent['sectionExpanded']): void {
    this.sectionExpanded[section] = !this.sectionExpanded[section];
  }

  /** Tri-state options for the injury YES/NO/UNKNOWN selects. */
  triStateOptions = ['YES', 'NO', 'UNKNOWN'];

  /** The same tri-state list in the `{ key, text }` shape `cm-staticdropdown` (sympl-dropdown) needs.
   *  The stored value is the legacy YES/NO/UNKNOWN string, so key === text. */
  readonly triStateOptionList = this.triStateOptions.map((option) => ({ key: option, text: option }));

  private _eventNoRequestPending = false;

  constructor(
    modalService: BsModalService,
    cdRef: ChangeDetectorRef,
    private fb: FormBuilder,
    private ehService: EmployeeHealthService
  ) {
    super(modalService, cdRef);
  }

  /** Writes a `cm-staticdropdown` selection back onto the row control. `cm-staticdropdown` is NOT a
   *  ControlValueAccessor, so the value is bound one-way and pushed back here (the
   *  discharge-planning/sociodemographic-info precedent). Guarded on `isInquiry` and on the control's
   *  own disabled state so a read-only form can never be mutated (AB#1707171). */
  public setTriState(event: CustomEvent<string> | { detail?: string }, row: UntypedFormGroup, fieldName: string): void {
    const control = row?.get(fieldName);
    if (!control || this.isInquiry || control.disabled) {
      return;
    }
    const value = (event as { detail?: string })?.detail ?? '';
    if (control.value === value) {
      return;
    }
    control.setValue(value);
    control.markAsDirty();
    control.markAsTouched();
  }

  /** Row builder for the Injuries expandable grid. Event No. is generated only off the Event Date field
   *  changing (see `onInjuryEventDateChanged`), not here on row creation and not on expanding an existing
   *  row — generating for already-populated rows was found to contribute to the server-side counter
   *  user-driven trigger only. */
  public injuryRowBuilder = (): UntypedFormGroup => buildEmployeeHealthRow('Injuries', this.fb, this.customValidators);

  /** (changed) handler for the Event Date field. Generates the next Event No. only when it is currently
   *  blank — mirrors the blank-check in legacy `Injuries.vb:597-604`, scoped to the Event Date trigger */
  public onInjuryEventDateChanged(row: UntypedFormGroup): void {
    if (!row || row.get('EventNo')?.value || !row.get('EventDate')?.value || this._eventNoRequestPending) {
      return;
    }
    this._eventNoRequestPending = true;
    this.subSink.sink = this.ehService.getIncidentNumber().subscribe({
      next: (eventNo) => {
        if (!row.get('EventNo')?.value) {
          row.get('EventNo')?.setValue(eventNo);
        }
        this._eventNoRequestPending = false;
      },
      error: () => { this._eventNoRequestPending = false; },
    });
  }
}
