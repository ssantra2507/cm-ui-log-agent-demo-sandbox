import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, Output, EventEmitter, Input, ViewChild } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { HelpService } from 'src/cm-help/service/help.service';
import { OutSideClickDirective } from 'src/cm-core/directives/hide-on-click-outside.directive';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CareportLaunchComponent } from 'src/cm-case-management/careport-launch/careport-launch.component';
import { ListDropdownComponent } from 'src/cm-app/app/ui/list-dropdown/list-dropdown.component';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { ModuleInfo } from 'src/cm-model/documen-generate';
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
  constructor(
    protected modalService: BsModalService,
    protected fb: UntypedFormBuilder,
    protected helpService: HelpService
  ) {}
  public supportServicesHistory() {
    this.showEntry = !this.showEntry;
  }

  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('HCMSupportServices');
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
