import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ModalModule } from 'ngx-bootstrap/modal';
import { BS_MODAL_PROVIDERS } from 'src/cm-core/classes/bs-modal-providers';
import { ListboxModule } from 'primeng/listbox';
import { PopoverModule } from 'ngx-bootstrap/popover';
import { ToastrModule } from 'ngx-toastr';
import { TableModule } from 'primeng/table';
import { MenuModule } from 'primeng/menu';
import { NgxSpinnerModule } from 'ngx-spinner';
import { NgSelectModule } from '@ng-select/ng-select';
import { WorklistConfigComponent } from './containers/worklist-config/worklist-config.component';
import { ReadmissionhistoryComponent } from './containers/readmissionhistory/readmissionhistory.component';
import { SpecialinstructionsComponent } from './containers/specialinstructions/specialinstructions.component';
import { WorklistOptionsComponent } from './containers/worklist-options/worklist-options.component';
import { WorklistRoutingModule } from './worklist-routing.module';
import { WorklistComponent } from './containers/worklist/worklist.component';

@NgModule({
  declarations: [
    WorklistComponent,
    WorklistOptionsComponent,
    WorklistConfigComponent,
    ReadmissionhistoryComponent,
    SpecialinstructionsComponent,
  ],
  imports: [
    CommonModule,
    WorklistRoutingModule,
    FormsModule,
    TypeaheadModule,
    TooltipModule,
    CmCoreModule,
    ModalModule,
    ListboxModule,
    PopoverModule,
    ToastrModule.forRoot({
      positionClass: 'toast-bottom-center',
      preventDuplicates: true,
      timeOut: 4000,
      closeButton: true,
      tapToDismiss: true,
    }),
    TableModule,
    MenuModule,
    NgxSpinnerModule,
    NgSelectModule,
  ],
  providers: [...BS_MODAL_PROVIDERS],
  exports: [WorklistComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CmWorklistModule {}
