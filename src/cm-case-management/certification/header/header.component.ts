// NOTE: a shared replacement now exists at src/cm-core/layout/form-header (cm-form-header). This copy is
// intentionally left in place; it will be migrated separately. Do not copy this file into a new module.

import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  EffectRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { HelpService } from 'src/cm-help/service/help.service';
import { OutSideClickDirective } from 'src/cm-core/directives/hide-on-click-outside.directive';
import { MidasFunctions, ReporTrackDocumentListQuery } from 'projects/cm-midas-api';
import { CoreService } from 'src/cm-services/public-api';

import { CareportLaunchComponent } from 'src/cm-case-management/careport-launch/careport-launch.component';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { DocumentService } from 'src/cm-services/core/document.service';
@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [GenerateDocumentsComponent, CmCoreModule, OutSideClickDirective, CareportLaunchComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './header.component.scss',
})
export class HeaderComponent implements OnInit {
  protected showReview = false;
  /** Inquiry mode (always false) */
  isInquiryMode = false;
  /** Constructor for current instance
  * @param helpService is the instance of Help service
  /** Focus Entry Form */
  theForm: UntypedFormGroup = this.getDefaultForm();
  functionCode: MidasFunctions = MidasFunctions.URC;

  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
  @Input() moduleInfo: ModuleInfo;
  @Input() documentLength;
  public valueData: ReporTrackDocumentListQuery;

  @Output() toggleSidebarEvent = new EventEmitter();
  @Output() validateFormEmitter = new EventEmitter<string>();
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  @Output() documentListToastEmitter = new EventEmitter<number>();
  public countEffect: EffectRef;
  @Input() encounterOID;
  @Input() patientOID;

  constructor(
    protected modalService: BsModalService,
    protected fb: UntypedFormBuilder,
    protected helpService: HelpService,
    protected documentService: DocumentService,
    protected coreService: CoreService
  ) {}

  ngOnInit(): void {}

  /** getDefaultForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */

  private getDefaultForm() {
    return this.fb.group({
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    });
  }

  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('HCMCertification_HCMCert');
  }

  public emitSidebarChange() {
    this.toggleSidebarEvent.emit();
  }

  validateForm(event) {
    this.validateFormEmitter.emit(event);
  }
  documentListToast() {
    this.documentListToastEmitter.emit();
  }
}
