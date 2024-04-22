import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConcurrentReviewEntryComponent } from './concurrent-review-entry.component';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';

describe('ConcurrentReviewEntryComponent', () => {
  let component: ConcurrentReviewEntryComponent;
  let fixture: ComponentFixture<ConcurrentReviewEntryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConcurrentReviewEntryComponent],
      providers: [
        AuthenticationService,
        PatientService,
        Router,
        ActivatedRoute,
        BsModalService,
        OpenitemsService,
        LockingService,
        CoreService,
        AccessLogService,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConcurrentReviewEntryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call toggleExpandCollapseBtn for Accordion', () => {
    component['toggleExpandCollapseBtn']('detailsAccordion');
    expect(component['toggleExpandCollapseBtn']).toBeDefined();
  });
});
