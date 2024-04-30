import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ConcurrentReviewHistoryComponent } from '../concurrent-review-history/concurrent-review-history.component';

@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [CommonModule, CmCoreModule,ConcurrentReviewHistoryComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss'
})
export class HeaderComponent {
  showReview=false;
  constructor(){}
  reviewHistory(){
   this.showReview=!this.showReview
  }
}
