import { AfterContentChecked, AfterViewInit, Component, inject, OnInit, ViewChild } from '@angular/core';
import { FieldType } from '@ngx-formly/core';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { BehaviorSubject } from 'rxjs';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { UserFieldsModel } from 'src/cm-model/user-fields';
import { RulesService } from 'src/cm-services/core/rules.service';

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
<<<<<<< HEAD
          *ngIf="activeTabIndex === index || renderedTabs.includes(tabMapping[f?.id])">
           @defer(on viewport){ 
=======
          *ngIf="activeTabIndex === index || renderedTabs.includes(tabMapping[f?.id])"
          [hidden]="f?.hide || (hideStatus | async)"
        >
>>>>>>> 8f2bdd7baa1f35ce242c4bef7b0289d0bf2d9304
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
  public ruleService = inject(RulesService);
  public hideStatus = new BehaviorSubject(false);
  /** View child of formly tab type component */
  @ViewChild('userFieldFormTabs') formTabs: TabsetComponent;

  /** after view init */
  ngAfterViewInit() {
    setTimeout(() => this.selectFirstVisibleTab(), 500);
  }

  ngOnInit() {
    this.isIpad = isIOSDevice();
    this.handleTabVisibilityCheck();
    for (let i = 0; i < this.field?.fieldGroup?.length; i++) {
      this.tabMapping[this.field?.fieldGroup[i]?.id] = i;
      if (!this.field?.fieldGroup[i]?.hide) {
        this.renderedTabs.push(i);
      }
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
  public handleTabVisibilityCheck() {
    this.ruleService.tabIsVisibleModel$.subscribe((model: UserFieldsModel) => {
      if (model?.isVisible.size > 0) {
        for (const [key, value] of model.isVisible) {
          if (key === this.field?.fieldGroup[this.tabIndex]?.id?.split('-')[1] && value === false) {
            this.hideStatus.next(true);
          } else {
            this.hideStatus.next(false);
          }
        }
      }
    });
  }
}
