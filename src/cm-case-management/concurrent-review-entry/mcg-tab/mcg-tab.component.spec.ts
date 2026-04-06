import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { MCGTabComponent } from './mcg-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HCMService,
  HelpService as ApiHelpService,
  HomeService,
  MCGIntegrationService,
  PatientService,
} from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { AuthenticationService } from 'src/cm-services/public-api';
import { NgxSpinnerService } from 'ngx-spinner';
import { Subscription } from 'rxjs';

describe('MCGTabComponent', () => {
  let component: MCGTabComponent;
  let fixture: ComponentFixture<MCGTabComponent>;
  let formBuilder: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        MCGTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [ApiAuthService, ApiCoreService, ApiHelpService, AuthenticationService, BsModalRef, BsModalService, FormBuilder, HCMService, HomeService, MCGIntegrationService, NgxSpinnerService, PatientService],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(MCGTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    component.theForm = formBuilder.group({
      MillimanResults: [''],
      MillimanGuidelines: formBuilder.array([]),
    });
    fixture.detectChanges();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set mcgGuidelines from theData when available', () => {
      const guidelines = [{ id: 1 }];
      component.theData = { ConcurrentReviews: [{ MillimanGuidelines: guidelines }] };
      component.theModel = null;
      component.ngOnInit();
      expect(component.mcgGuidelines).toEqual(guidelines);
    });

    it('should fall back to theModel when theData has no MillimanGuidelines', () => {
      const guidelines = [{ id: 2 }];
      component.theData = { ConcurrentReviews: [{ MillimanGuidelines: null }] };
      component.theModel = { ConcurrentReviews: [{ MillimanGuidelines: guidelines }] };
      component.ngOnInit();
      expect(component.mcgGuidelines).toEqual(guidelines);
    });

    it('should default to empty array when neither has MillimanGuidelines', () => {
      component.theData = null;
      component.theModel = null;
      component.ngOnInit();
      expect(component.mcgGuidelines).toEqual([]);
    });
  });

  describe('ismcgEditReview', () => {
    it('should return true when theModel has MillimanGuidelines', () => {
      component.theModel = { ConcurrentReviews: [{ MillimanGuidelines: [{ id: 1 }] }] };
      expect(component.ismcgEditReview()).toBeTrue();
    });

    it('should return true when MillimanResults form value has length > 0', () => {
      component.theModel = { ConcurrentReviews: [{ MillimanGuidelines: [] }] };
      component.theForm.get('MillimanResults').setValue('some results');
      expect(component.ismcgEditReview()).toBeTrue();
    });

    it('should return undefined (falsy) when no guidelines and no results', () => {
      component.theModel = { ConcurrentReviews: [{ MillimanGuidelines: [] }] };
      component.theForm.get('MillimanResults').setValue('');
      expect(component.ismcgEditReview()).toBeFalsy();
    });
  });

  describe('clearEmpty', () => {
    it('should handle null input without error', () => {
      expect(() => component.clearEmpty(null)).not.toThrow();
    });

    it('should handle undefined input without error', () => {
      expect(() => component.clearEmpty(undefined)).not.toThrow();
    });

    it('should not modify array with no empty items', () => {
      const arr = [{ a: 1 }, { b: 2 }];
      component.clearEmpty(arr);
      expect(arr.length).toBe(2);
    });
  });

  describe('updateMCGGrid', () => {
    it('should update mcgGuidelines and MillimanResults from info', () => {
      const info = {
        Guidelines: [{ id: 1 }],
        mcgSummary: { Text: 'summary text' },
      } as any;
      component.theModel = { ConcurrentReviews: [{}] };
      component.theData = { ConcurrentReviews: [{}] };
      component.updateMCGGrid(info);
      expect(component.mcgGuidelines).toEqual([{ id: 1 }]);
      expect(component.theForm.get('MillimanResults').value).toBe('summary text');
    });

    it('should update theModel ConcurrentReviews when not null', () => {
      const info = {
        Guidelines: [{ id: 1 }],
        mcgSummary: { Text: 'test' },
      } as any;
      component.theModel = { ConcurrentReviews: [{}] };
      component.theData = null;
      component.updateMCGGrid(info);
      expect(component.theModel.ConcurrentReviews[0].MillimanGuidelines).toEqual([{ id: 1 }]);
      expect(component.theModel.ConcurrentReviews[0].MillimanResults).toBe('test');
    });

    it('should not throw when theModel ConcurrentReviews[0] is null', () => {
      const info = {
        Guidelines: [],
        mcgSummary: { Text: '' },
      } as any;
      component.theModel = { ConcurrentReviews: [null] };
      component.theData = { ConcurrentReviews: [null] };
      expect(() => component.updateMCGGrid(info)).not.toThrow();
    });
  });

  describe('getButtonText', () => {
    it('should return "Edit review" when ismcgEditReview returns true', () => {
      spyOn(component, 'ismcgEditReview').and.returnValue(true);
      expect(component['getButtonText']()).toBe('Edit review');
    });

    it('should return "Generate review" when ismcgEditReview returns falsy', () => {
      spyOn(component, 'ismcgEditReview').and.returnValue(undefined);
      expect(component['getButtonText']()).toBe('Generate review');
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe getMCGSummarySub when it exists', () => {
      component.getMCGSummarySub = new Subscription();
      const spy = spyOn(component.getMCGSummarySub, 'unsubscribe');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });

    it('should unsubscribe finishedSubscriber when it exists', () => {
      component.finishedSubscriber = new Subscription();
      const spy = spyOn(component.finishedSubscriber, 'unsubscribe');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });

    it('should not throw when subscriptions are undefined', () => {
      component.getMCGSummarySub = undefined;
      component.finishedSubscriber = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });
});
