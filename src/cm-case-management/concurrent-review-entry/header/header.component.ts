import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component } from '@angular/core';
import { ConcurrentReviewHistoryComponent } from 'src/cm-case-management/concurrent-review-history/concurrent-review-history.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [CommonModule, CmCoreModule,ConcurrentReviewHistoryComponent ],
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
