import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, Output, EventEmitter, Input } from '@angular/core';
import { ConcurrentReviewHistoryComponent } from 'src/app/cm-case-management/concurrent-review-history/concurrent-review-history.component';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { HelpService } from 'src/app/cm-help/service/help.service';
import { OutSideClickDirective } from 'src/app/cm-core/directives/hide-on-click-outside.directive';
@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [CommonModule, CmCoreModule, ConcurrentReviewHistoryComponent, OutSideClickDirective],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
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
}
