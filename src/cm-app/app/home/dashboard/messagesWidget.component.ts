import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, ViewEncapsulation } from '@angular/core';
import * as moment from 'moment';
import { MsgBoardLogOnMessages } from 'projects/cm-midas-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { HomeService } from 'src/cm-services/public-api';
import { BaseWidgetComponent } from './basewidget.component';

@Component({
  selector: 'cm-messages-widget',
  templateUrl: './messagesWidget.component.html',
  styleUrls: ['../../app.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class MessagesWidgetComponent extends BaseWidgetComponent<null> implements OnInit {
  public boardMessages: MsgBoardLogOnMessages;

  constructor(public homeService: HomeService, changeDetector: ChangeDetectorRef, dashboardService: DashboardService) {
    super(changeDetector, dashboardService);
  }

  async ngOnInit() {
    super.ngOnInit();
    this.homeService.updateWorkListLabel();
    this.boardMessages = await this.homeService.getBoardMessages().toPromise();
  }

  /** Format Date/Time timestamp
   * @param dt is the date-string to be formatted
   * @param tm is the time-string to be formatted
   */
  public toDateTime(dt: string, tm: string): string {
    if (!dt) {
      return null;
    }
    const mom = moment(dt + tm.substring(0, 2) + ':' + tm.substring(2, 4), 'MMDDYYYY hh:mm A');
    return mom.format('MM/DD/YYYY hh:mm A');
  }

  // public toolbarMenuSelected(): void {
  //   this.removeWidget();
  // }
}
