// NOTE: a shared replacement now exists at src/cm-core/layout/form-header (cm-form-header). This copy is
// intentionally left in place; it will be migrated separately. Do not copy this file into a new module.

import { CommonModule } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  EffectRef,
  EventEmitter,
  HostListener,
  Input,
  OnInit,
  Output,
  ViewChild,
  effect,
  ChangeDetectionStrategy
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { HelpService } from 'src/cm-help/service/help.service';
import { OutSideClickDirective } from 'src/cm-core/directives/hide-on-click-outside.directive';
import { HCMService, MidasFunctions, ReporTrackDocumentListQuery } from 'projects/cm-midas-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { AuthenticationService, CoreService, PatientService } from 'src/cm-services/public-api';
import { DomSanitizer } from '@angular/platform-browser';
import { CareportLaunchComponent } from 'src/cm-case-management/careport-launch/careport-launch.component';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { LoaderService } from 'src/cm-services/core/loader.service';
@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [CommonModule, CmCoreModule, OutSideClickDirective, CareportLaunchComponent, GenerateDocumentsComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './header.component.scss',
})
export class HeaderComponent extends CleanUpComponent implements OnInit {
  protected showReview = false;
  /** attachModalRef is the BSModalRef for the Attachments dialog */
  private attachModalRef: BsModalRef;
  /** Inquiry mode (always false) */
  isInquiryMode = false;
  public valueData: ReporTrackDocumentListQuery;

  public countEffect: EffectRef;
  isTabDevice: boolean;
  isPortrait: boolean;
  /** Constructor for current instance
  * @param helpService is the instance of Help service
  /** Focus Entry Form */
  theForm: UntypedFormGroup = this.getDefaultForm();
  functionCode: MidasFunctions = MidasFunctions.URDP;
  @Input() moduleInfo: ModuleInfo;
  @Output() validateFormEmitter = new EventEmitter<string>();
  @Input() documentLength;
  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
  @Input() encounterOID;
  @Input() patientOID;
  @Input() documentSidebarEnabled;
  @Output() toggleSidebarEvent = new EventEmitter();
  @Output() toggleSidebarDocumentEvent = new EventEmitter<number>();
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  constructor(
    protected modalService: BsModalService,
    protected hcmApiService: HCMService,
    protected fb: UntypedFormBuilder,
    protected helpService: HelpService,
    protected authenticationService: AuthenticationService,
    protected patientService: PatientService,
    protected documentService: DocumentService,
    protected sidebarCommentService: SidebarCommentsService,
    protected coreService: CoreService,
    protected toastService: ToastNotificationService,
    private sanitizer: DomSanitizer,
    private breakpointObserver: BreakpointObserver,
    protected loaderService: LoaderService
  ) {
    super();
    this.countEffect = effect(() => {
      const triggerCount = this.coreService.countOfDocument();
      if (triggerCount) {
        this.countOfList(this.valueData);
      }
    });
    this.isTabDevice = isIOSDevice();
  }
  @HostListener('window:resize')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onResize() {
    this.breakpointObserver.observe(['(max-width: 1024px)']).subscribe((state: BreakpointState) => {
      this.isPortrait = state.matches ? true : false;
    });
  }
  ngOnInit(): void {
    this.valueData = {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      FunctionCode: this.functionCode,
      PatientOID: this.patientOID,
      EncounterOID: this.encounterOID,
    };
    this.countOfList(this.valueData);
  }

  /** getDefaultForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */

  private getDefaultForm() {
    return this.fb.group({
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    });
  }

  /** countFiles */
  public CountFiles() {
    const f = new Filefunctions();
    return this.theForm ? f.CountFiles(this.theForm) : 0;
  }
  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('HCMDischargePlanning_HCMDischPlanning');
  }
  public countOfList(valueOfData?) {
    this.subSink.sink = this.documentService?.documentCount(valueOfData || this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
    });
  }
  documentListToast() {
    this.toggleSidebarDocumentEvent.emit(this.documentLength);
  }

  public emitSidebarChange() {
    this.toggleSidebarEvent.emit();
  }
  validateForm(event: string): void {
    this.validateFormEmitter.emit(event);
  }
}
