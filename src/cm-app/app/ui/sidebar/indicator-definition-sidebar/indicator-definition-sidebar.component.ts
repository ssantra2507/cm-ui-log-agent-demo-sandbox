import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { SmarTrackRulesIndicatorRestrictions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { RestrictionMultiselectComponent } from 'src/cm-core/controls/restriction-multiselect/restriction-multiselect.component';
import {
  IndicatorDefinitionSidebarAction,
  IndicatorDefinitionSidebarDetails,
  IndicatorSettingsSidebarDetails,
  IndicatorSummarySection,
} from 'src/cm-model/indicator-definition';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { SubSink } from 'subsink';
import { TruncationCheckDirective } from 'src/cm-core/directives/truncation-check.directive';

@Component({
  selector: 'cm-app-indicator-definition-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CmCoreModule,
    RestrictionMultiselectComponent,
    TruncationCheckDirective,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-definition-sidebar.component.html',
  styleUrl: './indicator-definition-sidebar.component.scss',
})
export class IndicatorDefinitionSidebarComponent implements OnInit, OnDestroy {
  public details: IndicatorDefinitionSidebarDetails | null = null;
  protected readonly notesMaxLength = 32500;

  private readonly subSink = new SubSink();
  private readonly sidebarCommentStatus = inject(SidebarCommentsService);

  ngOnInit(): void {
    this.subSink.sink = this.sidebarCommentStatus
      .getIndicatorDefinitionDetails()
      .subscribe((details: IndicatorDefinitionSidebarDetails | null) => (this.details = details));
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  get settings(): IndicatorSettingsSidebarDetails | null {
    return this.details?.view === 'settings' ? this.details.settings : null;
  }

  get rule(): Extract<IndicatorDefinitionSidebarDetails, { view: 'rule' }> | null {
    return this.details?.view === 'rule' ? this.details : null;
  }

  get sections(): IndicatorSummarySection[] {
    return this.details?.view === 'summary' ? this.details.sections : [];
  }

  get dividedAfter(): number {
    return this.details?.view === 'summary' ? this.details.dividedAfter : -1;
  }

  act(action: IndicatorDefinitionSidebarAction): void {
    this.sidebarCommentStatus.requestIndicatorDefinitionAction(action);
  }

  navigate(index: number, event?: Event): void {
    event?.preventDefault();
    this.act({ type: 'navigate', index });
  }

  onDisplayWhereChange(event: Event): void {
    this.act({ type: 'displayWhere', value: `${(event as CustomEvent<string>)?.detail ?? ''}` });
  }

  onRestrictionsChanged(restrictions: SmarTrackRulesIndicatorRestrictions[]): void {
    this.act({ type: 'restrictionsChanged', value: restrictions });
  }

  fieldError(name: string, label: string): string {
    const settings = this.settings;
    const control = settings?.form?.get(name);
    if (!control || control.valid || control.disabled || !(control.touched || settings.showErrors)) {
      return '';
    }
    if (name === 'ReferenceDateVar' && control.hasError('required') && settings.showErrors) {
      return settings.referenceDateRequiredMessage;
    }
    return `${Utilities.validationError(control, label, true) || ''}`;
  }
}
