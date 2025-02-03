import { Component, OnInit, CUSTOM_ELEMENTS_SCHEMA, Output, EventEmitter } from '@angular/core';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { CoreService } from 'src/cm-services/public-api';
import { ActivatedRoute, Router } from '@angular/router';
import { HCMService } from 'projects/cm-midas-api';
import { ListDropdownComponent } from 'src/cm-app/app/ui/list-dropdown/list-dropdown.component';
import { CmCaseManagementService } from '../cm-case-management.service';
export interface ISymplListOption {
  key: number;
  text: string;
  secondaryText: string;
  icon: string;
}

@Component({
  selector: 'cm-app-support-services-history',
  standalone: true,
  imports: [CommonModule, ListDropdownComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './support-services-history.component.html',
  styleUrl: './support-services-history.component.scss',
})
export class SupportServicesHistoryComponent implements OnInit {
  reviews = [];
  listReviews = [];
  selectedFilterReview;
  functionCode;
  encounterOID;
  pateintOID;
  episodeOID: number;
  @Output() getEpisode = new EventEmitter<String>();
  disableStatus: boolean = false;
  constructor(
    private coreService: CoreService,
    private route: ActivatedRoute,
    private authservice: AuthenticationService,
    private router: Router,
    private hcmApiService: HCMService,
    private cmService: CmCaseManagementService
  ) {}

  ngOnInit() {
    this.cmService.getEpisodes().subscribe((episodes: unknown[]) => {
      this.listReviews = episodes;
    });
  }

  /**Load particular review on click of any list in review dropdown */
  protected loadReview(event) {
    /**selected review list details */
    const selectedReviewDropdown = this.listReviews?.find((f) => {
      return f?.key === event?.detail;
    });
    this.getEpisode?.emit(selectedReviewDropdown);
  }
}
