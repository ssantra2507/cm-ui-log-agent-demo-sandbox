// NOTE: a shared replacement now exists at src/cm-core/layout/form-header (cm-form-header). This copy is
// intentionally left in place; it will be migrated separately. Do not copy this file into a new module.

import { CUSTOM_ELEMENTS_SCHEMA, Component, Output, EventEmitter, Input, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { ConcurrentReviewHistoryComponent } from 'src/cm-case-management/concurrent-review-history/concurrent-review-history.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { HelpService } from 'src/cm-help/service/help.service';
import { OutSideClickDirective } from 'src/cm-core/directives/hide-on-click-outside.directive';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [CmCoreModule, ConcurrentReviewHistoryComponent, OutSideClickDirective, GenerateDocumentsComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  protected showReview = false;
  /** attachModalRef is the BSModalRef for the Attachments dialog */
  private attachModalRef: BsModalRef;
  /** Constructor for current instance
  * @param helpService is the instance of Help service
  /** Focus Entry Form */
  @Input() theForm: UntypedFormGroup;
  @Output() getEpisode = new EventEmitter<String>();
  @Output() isFormValid = new EventEmitter<String>();
  @Input() moduleInfo: ModuleInfo;
  @Output() documentListToastEmitter = new EventEmitter<string>();
  @Input() documentLength: number;
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
  items = [
    {
      key: '1',
      text: 'Review history',
      icon: 'si-history',
    },
  ];
  constructor(
    protected modalService: BsModalService,
    protected fb: UntypedFormBuilder,
    protected helpService: HelpService
  ) {}
  public reviewHistory() {
    this.showReview = !this.showReview;
  }

  /** getDefaultCaseMgmtForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */
  private getDefaultCaseMgmtForm() {
    return this.fb.group({
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    });
  }

  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('HCMConcurrentReview_HCMReview');
  }
  public sendEpisode(episode) {
    this.reviewHistory();
    this.getEpisode?.emit(episode);
  }
  public checkFormValidity(event: string) {
    this.isFormValid?.emit(event);
  }

  documentListToast() {
    this.documentListToastEmitter.emit();
  }
}
