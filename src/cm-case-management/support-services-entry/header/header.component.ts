import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, Output, EventEmitter, Input } from '@angular/core';
import { ConcurrentReviewHistoryComponent } from 'src/cm-case-management/concurrent-review-history/concurrent-review-history.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { HelpService } from 'src/cm-help/service/help.service';
import { OutSideClickDirective } from 'src/cm-core/directives/hide-on-click-outside.directive';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CareportLaunchComponent } from 'src/cm-case-management/careport-launch/careport-launch.component';
@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [
    CommonModule,
    CmCoreModule,
    ConcurrentReviewHistoryComponent,
    OutSideClickDirective,
    CareportLaunchComponent,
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
  @Output() getEpisode = new EventEmitter<String>();
  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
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
}
