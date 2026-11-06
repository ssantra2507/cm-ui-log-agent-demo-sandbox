import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { RouterModule } from '@angular/router';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ModalModule } from 'ngx-bootstrap/modal';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { PopoverModule } from 'ngx-bootstrap/popover';
import { CollapseModule } from 'ngx-bootstrap/collapse';
import { CmIntegrationModule } from 'src/cm-integration/cm-integration.module';
import { MenubarModule } from 'primeng/menubar';
import { MegaMenuModule } from 'primeng/megamenu';
import { ToastComponent } from 'src/cm-core/toast/toast.component';
import { MessageBoardEntryPanelComponent } from 'src/cm-system-management/message-board/message-board-entry-panel/message-board-entry-panel.component';
import { ProgressSpinnerComponent } from './progress-spinner/progress-spinner.component';
import { CriticalErrorComponent } from './pages/criticalerror/criticalerror.component';
import { FooterRdeComponent } from './footer-rde/footer-rde.component';
import { PatHeaderComponent } from './patheader/patheader.component';
import { SidebarComponent } from './sidebar/sidebar.component';
import { LayoutComponent } from './layout/layout.component';
import { HeaderComponent } from './header/header.component';
import { FooterComponent } from './footer/footer.component';
import { DocumentListComponent } from './document-list/document-list.component';
import { SystemRuleDefinitionSideBarComponent } from './system-rule-definition/system-rule-definition';
import { CommentTemplateDefnComponent } from './sidebar/comment-template-defn/comment-template-defn.component';
import { SmarTrackDefinitionSidebarComponent } from './sidebar/smartrack-definition-sidebar/smartrack-definition-sidebar.component';

@NgModule({
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  declarations: [
    LayoutComponent,
    HeaderComponent,
    FooterComponent,
    SidebarComponent,
    PatHeaderComponent,
    ProgressSpinnerComponent,
    CriticalErrorComponent,
    FooterRdeComponent,
  ],
  imports: [
    ToastComponent,
    CommonModule,
    BrowserAnimationsModule,
    RouterModule,
    FormsModule,
    TooltipModule.forRoot(),
    ModalModule.forRoot(),
    TypeaheadModule.forRoot(),
    ReactiveFormsModule,
    CmCoreModule,
    PopoverModule.forRoot(),
    CollapseModule.forRoot(),
    CmIntegrationModule,
    MenubarModule,
    MegaMenuModule,
    DocumentListComponent,
    MessageBoardEntryPanelComponent,
    SystemRuleDefinitionSideBarComponent,
    CommentTemplateDefnComponent,
    SmarTrackDefinitionSidebarComponent,

  ],
  exports: [LayoutComponent],
})
export class UiModule {}
