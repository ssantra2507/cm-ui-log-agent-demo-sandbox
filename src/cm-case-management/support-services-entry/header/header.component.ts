// NOTE: a shared replacement now exists at src/cm-core/layout/form-header (cm-form-header). This copy is
// intentionally left in place; it will be migrated separately. Do not copy this file into a new module.

import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, Output, EventEmitter, Input, ViewChild, HostListener, ChangeDetectionStrategy } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { HelpService } from 'src/cm-help/service/help.service';
import { OutSideClickDirective } from 'src/cm-core/directives/hide-on-click-outside.directive';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CareportLaunchComponent } from 'src/cm-case-management/careport-launch/careport-launch.component';
import { ListDropdownComponent } from 'src/cm-app/app/ui/list-dropdown/list-dropdown.component';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [
    CommonModule,
    CmCoreModule,
    ListDropdownComponent,
    OutSideClickDirective,
    CareportLaunchComponent,
    GenerateDocumentsComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  protected showEntry = false;
  /** attachModalRef is the BSModalRef for the Attachments dialog */
  private attachModalRef: BsModalRef;
  /** Constructor for current instance
  * @param helpService is the instance of Help service
  /** Focus Entry Form */
  @Input() theForm: UntypedFormGroup;
  @Input() isInquiry: boolean;
  @Input() disablelist: boolean;
  @Input() listReviews: [];
  @Input() theData;
  @Input() isDirty: boolean = false;
  @Input() formIdentifier;
  @Input() messageRef;
  @Input() disableFields: Boolean;

  @Output() isFormValid = new EventEmitter<String>();
  @Input() moduleInfo: ModuleInfo;
  @Input() documentSidebarEnabled;
  @Output() documentListToastEmitter = new EventEmitter<string>();
  @Input() documentLength: number;
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;

  @Output() getEpisode = new EventEmitter<String>();
  @Output() loadEpisode = new EventEmitter<String>();

  functionCode: MidasFunctions = MidasFunctions.URSE;
  items = [
    {
      key: '1',
      text: 'View support entries',
      icon: 'si-history',
    },
  ];
  public isTabDevice: boolean = false;
  isPortrait: boolean;
  constructor(
    protected modalService: BsModalService,
    protected fb: UntypedFormBuilder,
    private breakpointObserver: BreakpointObserver,
    protected helpService: HelpService
  ) {
    this.isTabDevice = isIOSDevice();
  }
  public supportServicesHistory() {
    this.showEntry = !this.showEntry;
  }
  @HostListener('window:resize')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onResize() {
    this.breakpointObserver.observe(['(max-width: 1024px)']).subscribe((state: BreakpointState) => {
      this.isPortrait = state.matches ? true : false;
    });
  }

  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('HCMSupportServices_HCMSupport');
  }
  public sendEpisode(episode) {
    this.supportServicesHistory();
    this.getEpisode?.emit(episode);
  }

  /**Load particular review on click of any list in review dropdown */
  protected loadReview(event) {
    this.loadEpisode.emit(event);
    this.showEntry = false;
  }
  //Generate Documents Emit Event
  public checkFormValidity(event: string) {
    this.isFormValid?.emit(event);
  }
  //Document list toast emitter
  documentListToast() {
    this.documentListToastEmitter.emit();
  }
}
