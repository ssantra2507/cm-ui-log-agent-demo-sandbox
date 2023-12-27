import { Component, OnInit, OnDestroy } from '@angular/core';
import { AuthenticationService } from 'src/cm-services/public-api';
import { SubSink } from 'subsink';

@Component({
  selector: 'cm-app-buttons',
  templateUrl: './buttons.component.html',
  styleUrls: ['./buttons.component.scss'],
})
export class ButtonsTabComponent implements OnInit , OnDestroy{
  private subSink = new SubSink();
  protected sideBarEnableStatus:boolean;
  constructor(private authenticationService:AuthenticationService){}
  onCancel() {}
  onSaveCont() {}
  onSaveClose() {}

  ngOnInit(): void {
    this.sideBarEnableStatus = !this.authenticationService.getSideBarState();
    console.log(this.sideBarEnableStatus);
    this.subSink.sink = this.authenticationService.sideBarVisibilityChanged.subscribe((data) => {
      this.sideBarEnableStatus = !(data) ? true : false;
    });
  }

  ngOnDestroy() {
    this.subSink.unsubscribe();
  }
}
