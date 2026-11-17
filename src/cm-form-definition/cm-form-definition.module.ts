import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { BsDropdownModule } from 'ngx-bootstrap/dropdown';
import { NgxSpinnerModule } from 'ngx-spinner';
import { CheckboxModule } from 'primeng/checkbox';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { RadioButtonModule } from 'primeng/radiobutton';
import { MultiSelectModule } from 'primeng/multiselect';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SymplBindingModule, SymplFormBindingModule } from '@symplr-ux/alloy-ng';
import { ContextMenuModule } from 'primeng/contextmenu';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { BreadCrumbComponent } from 'src/cm-app/app/ui/bread-crumb/bread-crumb.component';
import { TextareaCharacterCountComponent } from 'src/cm-core/controls/textarea-character-count/textarea-character-count.component';
import { DefaultPromptWidthComponent } from 'src/cm-core/controls/default-prompt-width/default-prompt-width.component';
import { TextcharcountComponent } from 'src/cm-core/controls/textcharcount/textcharcount.component';
import { FieldNameMaxLengthPipe } from 'src/cm-core/pipes/field-name-max-length.pipe';

import { DxButtonModule } from 'devextreme-angular/ui/button';
import { DxCheckBoxModule } from 'devextreme-angular/ui/check-box';
import { DxDataGridModule } from 'devextreme-angular/ui/data-grid';
import { DxDropDownButtonModule } from 'devextreme-angular/ui/drop-down-button';
import { DxSelectBoxModule } from 'devextreme-angular/ui/select-box';
import { DxTextBoxModule } from 'devextreme-angular/ui/text-box';
import { cmFormDefinitionRoutingModule } from './cm-form-definition-routing.module';
import { DynamicSubTabComponent } from './form-definition/fields-tab/dynamic-sub-tab/dynamic-sub-tab.component';
import { FieldsTabComponent } from './form-definition/fields-tab/fields-tab.component';
import { FieldsTabV2Component } from './form-definition/fields-tab-v2/fields-tab-v2.component';
import { InstructionsTabComponent } from './form-definition/fields-tab/instructions-tab/instructions-tab.component';
import { LayoutTabComponent } from './form-definition/fields-tab/layout-tab/layout-tab.component';
import { PromptTabComponent } from './form-definition/fields-tab/prompt-tab/prompt-tab.component';
import { FormDefinitionComponent } from './form-definition/formdefinition/form-definition.component';
import { FormsTabComponent } from './form-definition/forms-tab/forms-tab.component';
import { RulesTabComponent } from './form-definition/rules-tab/rules-tab.component';
import { QualifyingCriteriaTabComponent } from './form-definition/qualifying-criteria-tab/qualifying-criteria-tab.component';
import { PreviewScreenComponent } from './form-definition/preview-screen/preview-screen.component';
import { ButtonsTabComponent } from './form-definition/buttons/buttons.component';
import { RdeSaveOptionsTabComponent } from './form-definition/rde-save-options-tab/rde-save-options-tab.component';
import { FocusRestrictionInnerModalComponent } from './form-definition/forms-tab/focus-restriction-inner-modal/focus-restriction-inner-modal.component';
import { FocusRestrictionModalComponent } from './form-definition/focus-restriction-modal/focus-restriction-modal.component';
import { FocusRestrictionFieldComponent } from './form-definition/forms-tab/focus-restriction-field/focus-restriction-field.component';
import { QualifyingCreteriaModalComponent } from './form-definition/qualifying-creteria-modal/qualifying-creteria-modal.component';
import { ResponseTypeSubtabConfigComponent } from './form-definition/fields-tab/response-type-subtab-config/response-type-subtab-config.component';
import { LineTabComponent } from './form-definition/fields-tab/line-tab/line-tab.component';
import { ResponseSelectMultipleComponent } from './form-definition/fields-tab/response-select-multiple/response-select-multiple.component';
import { LabelTabComponent } from './form-definition/fields-tab/label-tab/label-tab.component';
import { PdropdownGeneralComponent } from './form-definition/fields-tab/pdropdown-general/pdropdown-general.component';
import { HtmlTabComponent } from './form-definition/fields-tab/html-tab/html-tab.component';
import { ImageTabComponent } from './form-definition/fields-tab/image-tab/image-tab.component';
import { NumericTabComponent } from './form-definition/fields-tab/numeric-tab/numeric-tab.component';
import { IndexDbService } from './form-definition/formdefinition/service/index-db.service';
import { ResponseRadiogroupComponent } from './form-definition/fields-tab/response-radiogroup/response-radiogroup.component';
import { TextTabComponent } from './form-definition/fields-tab/text-tab/text-tab.component';
import { ElapsedComponent } from './form-definition/fields-tab/elapsed/elapsed.component';
import { CommentsTabComponent } from './form-definition/fields-tab/comments-tab/comments-tab.component';
import { CategoricalTabComponent } from './form-definition/fields-tab/categorical-tab/categorical-tab.component';
import { ComputedTabComponent } from './form-definition/fields-tab/computed-tab/computed-tab.component';
import { ExplorerTabComponent } from './form-definition/fields-tab/explorer-tab/explorer-tab.component';
import { LookupTabComponent } from './form-definition/fields-tab/lookup-tab/lookup-tab.component';
import { RuleBuilderComponent } from './form-definition/rules-tab/rule-builder/rule-builder.component';
import { RowActionMenuComponent } from './form-definition/row-action-menu/row-action-menu.component';
@NgModule({
  declarations: [
    FormDefinitionComponent,
    // The redesigned Fields tab the shell renders (DevExtreme grid + row drag-and-drop).
    FieldsTabV2Component,
    // DELIBERATE FALLBACK, decided 2026-09-03 — not dead code by accident.
    //
    // FieldsTabComponent (fields-tab/) is referenced by no template: the shell renders
    // <cm-app-fields-tab-v2>. It stays declared so reverting the rollout is a one-line template
    // change, and because its 19 response-type sub-tab components live under the same folder and are
    // reused by v2 through <cm-app-response-type-subtab-config>.
    //
    // Cost of keeping it: it compiles but is never exercised, so it WILL drift from v2 — the two no
    // longer even share a grid engine (v2 is DevExtreme, this is p-table). Anyone changing the
    // field-row contract (FieldTabService.populateFieldTable, FocusCriteriaDefnCriteria) must update
    // both or delete this one. Revisit once v2 has been verified against a real >2,000-field
    // definition — at that point delete it.
    FieldsTabComponent,
    RulesTabComponent,
    // Row kebab for the Fields (v2) and Rules grids — ngx-bootstrap dropdown in place of sympl-quick-menu.
    RowActionMenuComponent,
    FormsTabComponent,
    InstructionsTabComponent,
    PromptTabComponent,
    LayoutTabComponent,
    DynamicSubTabComponent,
    QualifyingCriteriaTabComponent,
    PreviewScreenComponent,
    ButtonsTabComponent,
    BreadCrumbComponent,
    RdeSaveOptionsTabComponent,
    FocusRestrictionModalComponent,
    TextcharcountComponent,
    TextareaCharacterCountComponent,
    DefaultPromptWidthComponent,
    FocusRestrictionInnerModalComponent,
    FocusRestrictionFieldComponent,
    QualifyingCreteriaModalComponent,
    ResponseTypeSubtabConfigComponent,
    LineTabComponent,
    ResponseSelectMultipleComponent,
    LabelTabComponent,
    PdropdownGeneralComponent,
    HtmlTabComponent,
    ImageTabComponent,
    NumericTabComponent,
    ResponseRadiogroupComponent,
    TextTabComponent,
    ElapsedComponent,
    CommentsTabComponent,
    CategoricalTabComponent,
    ComputedTabComponent,
    ExplorerTabComponent,
    LookupTabComponent,
  ],
  imports: [
    CommonModule,
    cmFormDefinitionRoutingModule,
    ReactiveFormsModule,
    FormsModule,
    NgSelectModule,
    RadioButtonModule,
    CmCoreModule,
    TableModule,
    CheckboxModule,
    NgxSpinnerModule,
    SymplFormBindingModule,
    SymplBindingModule,
    TabsModule,
    TooltipModule,
    BsDropdownModule,
    DropdownModule,
    MultiSelectModule,
    ContextMenuModule,
    DragDropModule,
    // The rule builder and its five `cm-fd-logic-*` primitives are standalone, so they are imported
    // rather than declared. Only the top of that tree needs listing here — it imports its own children.
    RuleBuilderComponent,
    // Fields tab (v2) Field Name `maxlength` — a pure pipe so the grid cell doesn't recompute it every pass.
    FieldNameMaxLengthPipe,
    // Fields tab (v2) grid, its cell editors and its toolbar. DevExtreme is already a repo
    // dependency (charts, scheduler, tree-list); this is its first *data grid*, so treat
    // fields-tab-v2 as the reference implementation for any grid that follows.
    DxDataGridModule,
    DxTextBoxModule,
    DxSelectBoxModule,
    DxCheckBoxModule,
    DxDropDownButtonModule,
    DxButtonModule,
  ],
  providers: [IndexDbService],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class cmFormDefinitionModule {}
