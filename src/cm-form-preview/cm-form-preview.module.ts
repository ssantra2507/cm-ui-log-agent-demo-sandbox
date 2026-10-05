import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/public_api';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ListboxModule } from 'primeng/listbox';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { FormPreviewComponent } from './component/form-preview/form-preview.component';
import { FormPreviewFormComponent } from './component/form-preview-form/form-preview-form.component';
import { FormPreviewRoutingModule } from './form-preview-routing.module';
/**
 * Ng module
 */
@NgModule({
  declarations: [FormPreviewComponent],
  imports: [
    FormPreviewRoutingModule,
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    CmCoreModule,
    ListboxModule,
    TooltipModule.forRoot(),
    TableModule,
    DropdownModule,
    // standalone - shared with the Form Definition preview modal
    FormPreviewFormComponent,
  ],
  exports: [FormPreviewComponent, FormPreviewFormComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [CMValidators, Utilities],
})
export class CmFormPreviewModule {}
