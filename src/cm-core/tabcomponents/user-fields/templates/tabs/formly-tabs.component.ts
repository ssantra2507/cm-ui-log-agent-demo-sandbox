import {
  AfterContentChecked,
  AfterViewInit,
  Component,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FieldType, FormlyFieldConfig } from '@ngx-formly/core';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { BehaviorSubject } from 'rxjs';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { UserFieldsModel } from 'src/cm-model/user-fields';
import { RulesService } from 'src/cm-services/core/rules.service';

/** Formly tab Component */
@Component({
  standalone: false,
  selector: 'formly-tab',
  template: `
    <tabset class="formly-tabs" id="cm-formly-tabs" #userFieldFormTabs type="pills">
      @for (f of field.fieldGroup; track f; let index = $index) {
      <tab
        [id]="f.id"
        [heading]="f.templateOptions.tabTitle"
        [customClass]="isTabHidden(f) ? 'd-none' : ''"
        (selectTab)="this.onSelectTab(index)"
      >
        @if (activeTabIndex === index || renderedTabs.includes(tabMapping[f?.id])) {
        <div
          class="tab-body"
          [ngStyle]="
            f?.data?.fieldHeight
              ? {
                  'max-height': $safeNavigationMigration(f?.data?.fieldHeight) + 'px',
                  'overflow-x': enableHScroll($safeNavigationMigration(f?.data?.hScroll), isIpad) ? 'auto' : 'hidden'
                }
              : null
          "
          [hidden]="f?.hide || (hideStatus | async)"
        >
          <formly-form [model]="model" [fields]="f.fieldGroup" [options]="options" [form]="form"> </formly-form>
        </div>
        }
      </tab>
      }
    </tabset>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./formly-tabs.component.scss'],
})
/** tab component for our formly forms */
export class FormlyTabTypeComponent
  extends FieldType
  implements AfterViewInit, OnInit, AfterContentChecked, OnDestroy
{
  /** Actived step of formly tab type component */
  activedStep = 0;
  /** Array to hold the rendered tabs */
  renderedTabs: number[] = [];
  /** Active Tab Index */
  activeTabIndex: number = 0;

  tabIndex: number = 0;
  isIpad: boolean = false;
  tabMapping = {};
  public ruleService = inject(RulesService);
  public hideStatus = new BehaviorSubject(false);
  private readonly destroyRef = inject(DestroyRef);
  /** Single pending tab-visibility re-apply; coalesces the burst of emissions a rule pass fires. */
  private applyVisibilityTimer: ReturnType<typeof setTimeout> | null = null;
  /** View child of formly tab type component */
  @ViewChild('userFieldFormTabs') formTabs: TabsetComponent;

  /** after view init */
  ngAfterViewInit() {
    setTimeout(() => {
      // The rule pass may set tab visibility before the (lazily rendered) tabset <li> DOM
      // exists, in which case the imperative hide is lost. Re-apply from the model now that
      // the tabset view has rendered, then pick the first visible tab.
      this.applyTabVisibility(this.ruleService.context?.theModel);
      this.selectFirstVisibleTab();
    }, 500);
  }

  ngOnInit() {
    this.isIpad = isIOSDevice();
    this.handleTabVisibilityCheck();
    for (let i = 0; i < this.field?.fieldGroup?.length; i++) {
      this.tabMapping[this.field?.fieldGroup[i]?.id] = i;
      if (!this.isTabHidden(this.field?.fieldGroup[i])) {
        this.renderedTabs.push(i);
      }
    }
  }

  ngAfterContentChecked() {
    if (this.isTabHidden(this.field?.fieldGroup[this.tabIndex])) {
      this.selectFirstVisibleTab();
    }
  }

  /**
   * Whether a tab is hidden by a rule. Bound to the tab's customClass so the header (and pane) are hidden by the template
   * on the same change-detection pass the rule result lands in, instead of rendering and being hidden afterwards by the
   * DOM-query hide in RulesService.applyTabDomVisibility.
   * @param tabField the tab's formly field
   * @returns true when the tab is hidden
   */
  isTabHidden(tabField: FormlyFieldConfig): boolean {
    const fieldID = this.getTabFieldID(tabField);
    return !!tabField?.hide || (!!fieldID && this.ruleService.context?.theModel?.isVisible?.get(fieldID) === false);
  }

  /**
   * The FieldID of a tab field. Tab ids are built as `tab-${FieldID}`, so strip the prefix rather than splitting on '-'
   * (a FieldID may itself contain hyphens).
   * @param tabField the tab's formly field
   * @returns the FieldID, or undefined when the id is not a tab id
   */
  private getTabFieldID(tabField: FormlyFieldConfig): string | undefined {
    const id = tabField?.id;
    return id?.startsWith('tab-') ? id.substring('tab-'.length) : undefined;
  }

  /** selectFirstInvalidTab - A helper routine set the focus to the first tab that is invalid. */
  private selectFirstVisibleTab(): void {
    for (let i = 0; i < this.field?.fieldGroup?.length; i++) {
      let fieldGroup = this.field?.fieldGroup[i];
      if (!this.isTabHidden(fieldGroup)) {
        this.selectTab(i);
        break;
      }
    }
  }

  /** selectTab - Selects the tab matched by the tabID. Used for programmatically selecting a tab.
   * @param tabId - A number that indicates the index of the tab to select
   */
  private selectTab(tabId: number): void {
    if (this.formTabs?.tabs && this.formTabs.tabs[tabId]) {
      this.formTabs.tabs[tabId].active = true;
      this.onSelectTab(tabId);
    }
  }
  /** onSelectTab - Adds the selected tab to the Rendered Tabs Array and refresh Keyoti controls
   *  @param tabId - A number that indicates the index of the tab to select
   */
  private onSelectTab(tabId: number) {
    this.tabIndex = tabId;
    this.activeTabIndex = tabId;
    if (!this.renderedTabs.includes(tabId)) {
      this.renderedTabs = [tabId, ...this.renderedTabs];
      Utilities.refreshKeyotiControls();
    }
  }
  enableHScroll(dataHscroll: boolean, ipadDevice: boolean) {
    if (dataHscroll && ipadDevice) {
      return ipadDevice;
    } else if (dataHscroll && !ipadDevice) {
      return dataHscroll;
    } else if (!dataHscroll && !ipadDevice) {
      return dataHscroll;
    } else {
      return false;
    }
  }
  public handleTabVisibilityCheck() {
    this.ruleService.tabIsVisibleModel$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((model: UserFieldsModel) => {
        if (model?.isVisible.size > 0) {
          for (const [key, value] of model.isVisible) {
            if (key === this.getTabFieldID(this.field?.fieldGroup[this.tabIndex]) && value === false) {
              this.hideStatus.next(true);
            } else {
              this.hideStatus.next(false);
            }
          }
          // A rule pass emits once per changed field. Coalesce the burst into a single
          // deferred re-apply — cancel any still-pending one and reschedule — so we touch the
          // DOM once per burst instead of queuing an overlapping timeout per emission.
          // The defer also lets the tabset <li> DOM settle when the rule pass runs before the
          // tabs have rendered (the deterministic first apply is ngAfterViewInit, post-render).
          if (this.applyVisibilityTimer) {
            clearTimeout(this.applyVisibilityTimer);
          }
          this.applyVisibilityTimer = setTimeout(() => {
            this.applyVisibilityTimer = null;
            this.applyTabVisibility(model);
          }, 0);
        }
      });
  }

  ngOnDestroy() {
    if (this.applyVisibilityTimer) {
      clearTimeout(this.applyVisibilityTimer);
      this.applyVisibilityTimer = null;
    }
  }

  /**
   * Re-applies the show/hide DOM style for each tab header from the visibility model.
   * A tab whose FieldID maps to isVisible === false is hidden; otherwise it stays visible.
   * @param model the user-fields visibility model
   */
  private applyTabVisibility(model: UserFieldsModel | undefined) {
    if (!model?.isVisible) {
      return;
    }
    this.field?.fieldGroup?.forEach((f) => {
      const fieldID = this.getTabFieldID(f);
      if (fieldID && model.isVisible.has(fieldID)) {
        this.ruleService.applyTabDomVisibility(fieldID, model.isVisible.get(fieldID));
      }
    });
  }
}
