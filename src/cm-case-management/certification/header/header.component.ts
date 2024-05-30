import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, Input } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { HelpService } from 'src/cm-help/service/help.service';
import { OutSideClickDirective } from 'src/cm-core/directives/hide-on-click-outside.directive';
@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [CommonModule, CmCoreModule, OutSideClickDirective],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  protected showReview = false;
  /** attachModalRef is the BSModalRef for the Attachments dialog */
  private attachModalRef: BsModalRef;
  /** Inquiry mode (always false) */
  isInquiryMode = false;
  /** Constructor for current instance
  * @param helpService is the instance of Help service
  /** Focus Entry Form */
  theForm: UntypedFormGroup = this.getDefaultForm();

  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;

  constructor(
    protected modalService: BsModalService,
    protected fb: UntypedFormBuilder,
    protected helpService: HelpService
  ) {}

  /** attachFiles */
  public AttachFiles() {
    const f = new Filefunctions();
    f.AttachFile(
      this.theForm,
      this.attachModalRef,
      this.isInquiryMode,
      'Certification',
      this.modalService,
      [],
      this.isInquiry,
      this.disableFields
    );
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
    this.helpService?.loadHelpDocument('Certification');
  }
}
