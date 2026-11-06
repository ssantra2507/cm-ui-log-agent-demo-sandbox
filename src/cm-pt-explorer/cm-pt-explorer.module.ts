import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TreeModule } from 'primeng/tree';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ModalModule } from 'ngx-bootstrap/modal';
import { BS_MODAL_PROVIDERS } from 'src/cm-core/classes/bs-modal-providers';
import { CmPtExplorerRoutingModule } from './cm-pt-explorer-routing.module';
import { PtExplorerComponent } from './containers/pt-explorer/pt-explorer.component';

@NgModule({
  declarations: [PtExplorerComponent],
  imports: [
    CmPtExplorerRoutingModule,
    TreeModule,
    TableModule,
    TooltipModule,
    CommonModule,
    ModalModule,
  ],
  providers: [...BS_MODAL_PROVIDERS],
  exports: [PtExplorerComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CmPtExplorerModule {}
