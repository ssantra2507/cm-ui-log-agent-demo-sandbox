import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Dictionary, DictTerm } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { HomeService } from 'src/cm-services/public-api';
import { BaseWidgetComponent } from './basewidget.component';

@Component({
  selector: 'cm-rss-widget',
  templateUrl: './rssWidget.component.html',
  styleUrls: ['../../app.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class RssWidgetComponent extends BaseWidgetComponent<DictTerm> implements AfterViewInit {
  @ViewChild('rssFeed') public feedElement: ElementRef;

  constructor(
    public homeService: HomeService,
    changeDetector: ChangeDetectorRef,
    dashboardService: DashboardService,
    private modalService: BsModalService
  ) {
    super(changeDetector, dashboardService);
  }

  async ngAfterViewInit() {
    this.feedElement.nativeElement.innerHTML = await this.homeService.getRSSContents(this.options);
  }

  public onSettingsClick(): void {
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: Dictionary.RSSFeeds,
        lookuptitle: 'RSS Feeds',
        fieldLabelText: 'Select RSS feed for dashboard widget',
        selectionMode: 'single',
        searchSelectors: ['Code', 'Description'],
      },
      'dictionary-lookup-modal',
      false
    );

    let bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
      if (bsModalRef.content.selectedData.length === 1) {
        this.feedElement.nativeElement.innerHTML = '<div class="happytext">Loading...</div>';
        this.options = bsModalRef.content.selectedData[0];
        this.homeService.getRSSContents(this.options).then((content) => {
          this.feedElement.nativeElement.innerHTML = content;
        });
      }
    });
  }

  // public toolbarMenuSelected(event: CustomEvent): void {
  //   switch (event.detail) {
  //     case 'settings': {
  //       this.onSettingsClick();
  //       break;
  //     }
  //     case 'removeWidget': {
  //       this.removeWidget();
  //       break;
  //     }
  //   }
  // }
}
