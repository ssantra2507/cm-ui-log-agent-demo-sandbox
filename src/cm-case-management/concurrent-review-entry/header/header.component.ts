import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component } from '@angular/core';
import { ConcurrentReviewHistoryComponent } from 'src/cm-case-management/concurrent-review-history/concurrent-review-history.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';

@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [CommonModule, CmCoreModule, ConcurrentReviewHistoryComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  constructor(protected modalService: BsModalService, protected fb: UntypedFormBuilder) {}
  protected showReview = false;
  /** attachModalRef is the BSModalRef for the Attachments dialog */
  private attachModalRef: BsModalRef;
  /** Inquiry mode (always false) */
  isInquiryMode = false;
  /** Focus Entry Form */
  theForm: UntypedFormGroup = this.getDefaultCaseMgmtForm();

  public reviewHistory() {
    this.showReview = !this.showReview;
  }

  /** attachFiles */
  public AttachFiles() {
    const f = new Filefunctions();
    f.AttachFile(this.theForm, this.attachModalRef, this.isInquiryMode, 'Case Management', this.modalService);
  }
  /** getDefaultCaseMgmtForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */
  private getDefaultCaseMgmtForm() {
    return this.fb.group({
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    });
  }

  /** countFiles */
  public CountFiles() {
    const f = new Filefunctions();
    return this.theForm ? f.CountFiles(this.theForm) : 0;
  }
}
