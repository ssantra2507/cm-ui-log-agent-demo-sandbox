import { Component, OnInit, ViewChild,CUSTOM_ELEMENTS_SCHEMA, Input, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { AuthenticationService } from 'src/cm-services/public-api';
import * as moment from 'moment';

import { CommonModule } from '@angular/common';
import { DropdownModule } from 'primeng/dropdown';

import {ListboxModule} from 'primeng/listbox';
import { fieldMarkupText, isIOSDevice } from 'src/cm-core/classes/utilities';
import {
  CoreService,
} from 'src/cm-services/public-api';
import { ActivatedRoute, Router } from '@angular/router';
import { MidasFunctions } from 'projects/cm-midas-api';

@Component({
  selector: 'cm-app-concurrent-review-history',
  standalone: true,
  imports: [DropdownModule,CommonModule,ListboxModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './concurrent-review-history.component.html',
  styleUrl: './concurrent-review-history.component.scss'
})
export class ConcurrentReviewHistoryComponent implements OnInit {
  public isIOSDevice = isIOSDevice;
  reviews=[];
  filterReviews=[];
  listReviews=[];
  showEpisodes:boolean=false;
  constructor(
    private coreService: CoreService,
    private route: ActivatedRoute,
    private authservice:AuthenticationService
  ) {}

  ngOnInit() {
    const UserOID = this.authservice.getUser().OID;
    this.coreService.getEpisodes(
      this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions,
      +this.route?.snapshot?.paramMap?.get('EncounterOID'),
      +this.route?.snapshot?.paramMap?.get('PatientOID'),
      UserOID,
      0,
      null).subscribe((data)=>{
        if(data?.Episodes){
       this.showEpisodes=true
       for (const form of data?.Episodes) {
        const fields= form['Fields'];
        this.reviews = [...this.reviews, {date: fields[0],time:fields[1],reviewBy:fields[3],status:fields[4]}];
        this.filterReviews=this.reviews;
        this.listReviews=this.reviews.map((element,index)=>{
      
        return {
          key:index,
          text: element.date + "|" + " " + element.time,
          secondaryText:element.reviewBy ,
          icon: element.status === "PND" ? "si-timer-reset" : element.status === "CMP" ?  "si-check-circle" : "si-party-popper"
        }
      })
    }
  }
  });

  }

  filterNewReview(){
    console.log(this.reviews);
    const newreviews=this.filterReviews.filter((element)=>{
      return element.status===" "
    });
    this.listReviews=newreviews.map((element,index)=>{
    
      return {
        key:index,
        text: element.date + "|" + " " + element.time,
        secondaryText:element.reviewBy ,
        icon: element.status === "PND" ? "si-timer-reset" : element.status === "CMP" ?  "si-check-circle" : "si-party-popper"
      }
    })
  }

  filterCompletedReview(){
    console.log(this.reviews);
    const newreviews=this.filterReviews.filter((element)=>{
      return element.status==="CMP"
    });
    this.listReviews=newreviews.map((element,index)=>{
    
      return {
        key:index,
        text: element.date + "|" + " " + element.time,
        secondaryText:element.reviewBy ,
        icon: element.status === "PND" ? "si-timer-reset" : element.status === "CMP" ?  "si-check-circle" : "si-party-popper"
      }
    })
  }

  filterPendingReview(){
    const newreviews=this.filterReviews.filter((element)=>{
      return element.status==="PND"
    });
    this.listReviews=newreviews.map((element,index)=>{
    
      return {
        key:index,
        text: element.date + "|" + " " + element.time,
        secondaryText:element.reviewBy ,
        icon: element.status === "PND" ? "si-timer-reset" : element.status === "CMP" ?  "si-check-circle" : "si-party-popper"
      }
    })
  }

}
