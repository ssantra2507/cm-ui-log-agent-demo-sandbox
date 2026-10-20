import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { SmarTrackRulesIndicatorRestrictions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { RestrictionMultiselectComponent } from 'src/cm-core/controls/restriction-multiselect/restriction-multiselect.component';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { TruncationCheckDirective } from 'src/cm-core/directives/truncation-check.directive';
import { INDICATOR_NOTES_MAX } from 'src/cm-model/indicator-definition';
import {
  IndicatorSettingsSidebarDetails,
  SmarTrackDefinitionSidebarAction,
  SmarTrackDefinitionSidebarDetails,
  SmarTrackSummarySection,
  WorklistSettingsSidebarDetails,
} from 'src/cm-model/smartrack-definition';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';

/**
 * The SmarTrack definition panel of the global sidebar — the Settings and Rule summary views of Indicator
 * Definition (STDF) and Worklist / Rule Definition (STDW). The active editor publishes what to show through
 * `SidebarCommentsService.setSmarTrackDefinitionDetails`; the panel edits the editor's own form group live and
 * reports its actions back through `requestSmarTrackDefinitionAction`.
 */
@Component({
  selector: 'cm-app-smartrack-definition-sidebar',
  standalone: true,
  // OnPush: everything the template reads arrives through the `details` signal; form edits re-render from
  // their own DOM events. The editors publish a fresh details object whenever their errors change.
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    // CF-003: the Worklist Settings check boxes bind through formControlName.
    AlloyFormsModule,
    CmCoreModule,
    RestrictionMultiselectComponent,
    SelectFirstInvalidDirective,
    TruncationCheckDirective,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './smartrack-definition-sidebar.component.html',
  styleUrl: './smartrack-definition-sidebar.component.scss',
})
export class SmarTrackDefinitionSidebarComponent {
  readonly details = signal<SmarTrackDefinitionSidebarDetails | null>(null);
  protected readonly notesMaxLength = INDICATOR_NOTES_MAX;
  protected readonly selectInvalidField = signal(false);

  readonly settings = computed<IndicatorSettingsSidebarDetails | null>(() => {
    const details = this.details();
    return details?.view === 'settings' ? details.settings : null;
  });

  readonly worklistSettings = computed<WorklistSettingsSidebarDetails | null>(() => {
    const details = this.details();
    return details?.view === 'worklist-settings' ? details.settings : null;
  });

  readonly rule = computed<Extract<SmarTrackDefinitionSidebarDetails, { view: 'rule' }> | null>(() => {
    const details = this.details();
    return details?.view === 'rule' ? details : null;
  });

  readonly sections = computed<SmarTrackSummarySection[]>(() => {
    const details = this.details();
    return details?.view === 'summary' ? details.sections : [];
  });

  readonly dividedAfter = computed<number>(() => {
    const details = this.details();
    return details?.view === 'summary' ? details.dividedAfter : -1;
  });

  private readonly sidebarCommentStatus = inject(SidebarCommentsService);
  private lastRevealTick = 0;

  constructor() {
    this.sidebarCommentStatus
      .getSmarTrackDefinitionDetails()
      .pipe(takeUntilDestroyed())
      .subscribe((details: SmarTrackDefinitionSidebarDetails | null) => {
        this.details.set(details);
        this.scheduleReveal();
      });
  }

  act(action: SmarTrackDefinitionSidebarAction): void {
    this.sidebarCommentStatus.requestSmarTrackDefinitionAction(action);
  }

  navigate(index: number, event?: Event): void {
    event?.preventDefault();
    this.act({ type: 'navigate', index });
  }

  onDisplayWhereChange(event: Event): void {
    this.act({ type: 'displayWhere', value: `${(event as CustomEvent<string>)?.detail ?? ''}` });
  }

  onFollowupAttributeChange(event: Event): void {
    this.act({ type: 'followupAttribute', value: `${(event as CustomEvent<string>)?.detail ?? ''}` });
  }

  onRestrictionsChanged(restrictions: SmarTrackRulesIndicatorRestrictions[]): void {
    this.act({ type: 'restrictionsChanged', value: restrictions });
  }

  /** The active Settings view's form group (Indicator or Worklist). */
  private activeForm(): { form: UntypedFormGroup; showErrors: boolean } | null {
    return this.settings() ?? this.worklistSettings();
  }

  hasError(name: string): boolean {
    const settings = this.activeForm();
    const control = settings?.form?.get(name);
    return !!control && control.enabled && !!Utilities.hasError(control, settings.showErrors);
  }

  fieldError(name: string, label: string): string {
    if (!this.hasError(name)) {
      return '';
    }
    const control = this.activeForm().form.get(name);
    const settings = this.settings();
    if (settings && name === 'ReferenceDateVar' && control.hasError('required')) {
      return settings.referenceDateRequiredMessage;
    }
    return `${Utilities.validationError(control, label, true) || ''}`;
  }

  private scheduleReveal(): void {
    const tick = (this.settings() ?? this.worklistSettings())?.revealTick ?? 0;
    if (tick === this.lastRevealTick) {
      return;
    }
    this.lastRevealTick = tick;
    if (tick) {
      this.selectInvalidField.set(true);
    }
  }
}
