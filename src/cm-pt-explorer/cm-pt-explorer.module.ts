import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TreeModule } from 'primeng/tree';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ModalModule } from 'ngx-bootstrap/modal';
import { ToastComponent } from 'src/cm-core/toast/toast.component';
import { CmPtExplorerRoutingModule } from './cm-pt-explorer-routing.module';
import { PtExplorerComponent } from './containers/pt-explorer/pt-explorer.component';

@NgModule({
  declarations: [PtExplorerComponent],
  imports: [
    CmPtExplorerRoutingModule,
    TreeModule,
    TableModule,
    ToastComponent,
    TooltipModule.forRoot(),
    CommonModule,
    ModalModule.forRoot(),
    ToastComponent
  ],
  exports: [PtExplorerComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CmPtExplorerModule {}
