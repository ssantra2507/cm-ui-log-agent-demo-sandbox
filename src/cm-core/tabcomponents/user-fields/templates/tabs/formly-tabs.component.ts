import { AfterContentChecked, AfterViewInit, Component, OnInit, ViewChild } from '@angular/core';
import { FieldType } from '@ngx-formly/core';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';

/** Formly tab Component */
@Component({
  selector: 'formly-tab',
  template: `
    <tabset class="formly-tabs" id="cm-formly-tabs" #userFieldFormTabs type="pills">
      <tab
        *ngFor="let f of field.fieldGroup; let index = index"
        [id]="f.id"
        [heading]="f.templateOptions.tabTitle"
        (selectTab)="this.onSelectTab(index)"
      >
        <div
          class="tab-body"
          [ngStyle]="
            f?.data?.fieldHeight
              ? {
                  'max-height': f?.data?.fieldHeight + 'px',
                  'overflow-x': enableHScroll(f?.data?.hScroll, isIpad) ? 'auto' : 'hidden'
                }
              : null
          "
          *ngIf="activeTabIndex === index || renderedTabs.includes(tabMapping[f?.id])">
           @defer(on viewport){ 
          <formly-form [model]="model" [fields]="f.fieldGroup" [options]="options" [form]="form"> </formly-form>
        }
        @placeholder{
          <ngx-spinner [fullScreen]="true" type="ball-clip-rotate" size="medium"></ngx-spinner>
        }
        </div>
      </tab>
    </tabset>
  `,
  styleUrls: ['./formly-tabs.component.scss'],
})
/** tab component for our formly forms */
export class FormlyTabTypeComponent extends FieldType implements AfterViewInit, OnInit, AfterContentChecked {
  /** Actived step of formly tab type component */
  activedStep = 0;
  /** Array to hold the rendered tabs */
  renderedTabs: number[] = [];
  /** Active Tab Index */
  activeTabIndex: number = 0;

  tabIndex: number = 0;
  isIpad: boolean = false;
  tabMapping = {};
  /** View child of formly tab type component */
  @ViewChild('userFieldFormTabs') formTabs: TabsetComponent;

  /** after view init */
  ngAfterViewInit() {
    setTimeout(() => this.selectFirstVisibleTab(), 500);
  }

  ngOnInit() {
    this.isIpad = isIOSDevice();
    const fieldGroup = this.field?.fieldGroup;
    if (fieldGroup) {
      fieldGroup.forEach((item, index) => {
        this.tabMapping[item.id] = index;
        if (!item.hide) {
          this.renderedTabs.push(index);
        }
      });
    }

  }

  ngAfterContentChecked() {
    if (this.field?.fieldGroup[this.tabIndex]?.hide) {
      this.selectFirstVisibleTab();
    }
  }

  /** selectFirstInvalidTab - A helper routine set the focus to the first tab that is invalid. */
  private selectFirstVisibleTab(): void {
    for (let i = 0; i < this.field?.fieldGroup?.length; i++) {
      let fieldGroup = this.field?.fieldGroup[i];
      if (fieldGroup?.hide === false) {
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
}
