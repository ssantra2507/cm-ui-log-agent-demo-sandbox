import { AfterViewInit, Component, ViewChild } from '@angular/core';
import { FieldType } from '@ngx-formly/core';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { Utilities } from 'src/cm-core/classes/utilities';

/** Formly tab Component */
@Component({
  selector: 'formly-tab',
  template: `
    <tabset class="formly-tabs" id="cm-formly-tabs" #userFieldFormTabs type="pills">
      <tab
        *ngFor="let f of field.fieldGroup; let index = index"
        [id]="f.id"
        [heading]="f.templateOptions.tabTitle"
        (selectTab)="this.onSelectTab(f.id)"
      >
        <div
          class="tab-body"
          [ngStyle]="
            f?.data?.fieldHeight
              ? {
                  'max-height': f?.data?.fieldHeight + 'px',
                  'overflow-x': f?.data?.hScroll ? 'auto' : 'hidden'
                }
              : null
          "
          *ngIf="(formTabs?.tabs)[index]?.active || renderedTabs.includes(f.id)"
        >
          <formly-form [model]="model" [fields]="f.fieldGroup" [options]="options" [form]="form"> </formly-form>
        </div>
      </tab>
    </tabset>
  `,
  styleUrls: ['./formly-tabs.component.scss'],
})
/** tab component for our formly forms */
export class FormlyTabTypeComponent extends FieldType implements AfterViewInit {
  /** Actived step of formly tab type component */
  activedStep = 0;
  /** Array to hold the rendered tabs */
  renderedTabs: number[] = [];
  /** View child of formly tab type component */
  @ViewChild('userFieldFormTabs') formTabs: TabsetComponent;

  /** after view init */
  ngAfterViewInit() {
    setTimeout(() => this.selectFirstVisibleTab(), 500);
  }

  /** selectFirstInvalidTab - A helper routine set the focus to the first tab that is invalid. */
  private selectFirstVisibleTab(): void {
    if (document.getElementsByClassName('formly-tabs')?.length > 0) {
      const tabset = document.getElementsByClassName('formly-tabs')[0];
      const tabs = tabset.getElementsByTagName('LI');
      for (let i = 0; i < tabs.length; i++) {
        if ((tabs[i] as HTMLElement).style?.display !== 'none') {
          this.selectTab(i);
          break;
        }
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
    if (!this.renderedTabs.includes(tabId)) {
      this.renderedTabs = [tabId, ...this.renderedTabs];
      Utilities.refreshKeyotiControls();
    }
  }
}
