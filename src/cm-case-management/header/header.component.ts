import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Output } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { ConcurrentReviewHistoryComponent } from '../concurrent-review-history/concurrent-review-history.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Router } from '@angular/router';
import { EpisodeLUResults } from 'projects/cm-midas-api/model/episodeLUResults';

@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss'
})
export class HeaderComponent {
  episoderesult:EpisodeLUResults;
  encounter;
  patient;
  showReview=false;
  @Output() showReviewHistory = new EventEmitter<boolean>(false);
  constructor(private modalService:BsModalService){}
  reviewHistory(){
   this.showReviewHistory.emit(true);
  }
}
