import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { InterviewsTabComponent } from './interviews-tab.component';

describe('InterviewsTabComponent', () => {
  let component: InterviewsTabComponent;
  let fixture: ComponentFixture<InterviewsTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        InterviewsTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [FormBuilder, HomeService, CoreService, ApiCoreService, AuthService, AuthenticationService, CMValidators],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(InterviewsTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      Interviews: fb.array([]),
    });
    component.isInquiry = false;
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('getArray', () => {
    it('should return the FormArray for the Interviews grid', () => {
      expect(component.getArray('Interviews')).toBe(component.theForm.get('Interviews') as any);
    });
  });

  // verifies interviewRowBuilder (bound row-factory passed into the expandable grid) produces a fresh
  // Interviews row with Date/Time/Person/Notes fields plus a Files array
  describe('interviewRowBuilder', () => {
    it('should build a fresh Interviews row group', () => {
      const row = component.interviewRowBuilder();

      expect(row.get('DateOfInterview')).toBeTruthy();
      expect(row.get('TimeOfInterview')).toBeTruthy();
      expect(row.get('PersonInterviewed')).toBeTruthy();
      expect(row.get('InterviewNotes')).toBeTruthy();
      expect(row.get('Files')).toBeTruthy();
    });

    it('should build a new, independent group instance on each call', () => {
      const first = component.interviewRowBuilder();
      const second = component.interviewRowBuilder();

      expect(first).not.toBe(second);
    });
  });

  // verifies onInterviewChange re-applies/re-evaluates the conditional personInterviewedRequired
  // validator whenever Date, Time, or Person changes on an interview row
  describe('onInterviewChange', () => {
    it('should apply the personInterviewedRequired validator to a row with no group-level validator yet', () => {
      const row = component.interviewRowBuilder();
      row.clearValidators();
      row.updateValueAndValidity();
      row.get('DateOfInterview').setValue('01/01/2026');

      component.onInterviewChange(row);

      expect(row.errors).toEqual({ personInterviewedRequired: true });
    });

    it('should re-validate an already-validated row (validator already present) without duplicating it', () => {
      const row = component.interviewRowBuilder();
      row.get('DateOfInterview').setValue('01/01/2026');

      component.onInterviewChange(row);
      component.onInterviewChange(row);

      expect(row.errors).toEqual({ personInterviewedRequired: true });
    });

    it('should clear the error once Person Interviewed is filled in', () => {
      const row = component.interviewRowBuilder();
      row.get('DateOfInterview').setValue('01/01/2026');
      component.onInterviewChange(row);

      row.get('PersonInterviewed').setValue('Jane Doe');
      component.onInterviewChange(row);

      expect(row.errors).toBeNull();
    });

    it('should do nothing when passed a null/undefined row', () => {
      expect(() => component.onInterviewChange(null)).not.toThrow();
    });
  });

  // verifies onRowExpanded (fired when a row is expanded in the shared expandable-grid chrome) applies
  // the conditional validator to that specific row by index, mirroring the legacy rowExpand behavior
  describe('onRowExpanded', () => {
    it('should apply the personInterviewedRequired validator to the row at the given index', () => {
      component.getArray('Interviews').push(component.interviewRowBuilder());
      const row = component.getArray('Interviews').at(0);
      row.clearValidators();
      row.updateValueAndValidity();
      row.get('TimeOfInterview').setValue('10:00 AM');

      component.onRowExpanded(0);
      row.updateValueAndValidity();

      expect(row.errors).toEqual({ personInterviewedRequired: true });
    });

    it('should not throw when the index has no corresponding row', () => {
      expect(() => component.onRowExpanded(5)).not.toThrow();
    });
  });

  // The tab-consolidation redesign wrapped the Interview log grid in the outer "Interviews" section-name
  // layer this tab previously lacked, mirroring medical-tab's sectionExpanded/toggleSection.
  describe('collapsible section', () => {
    it('should default the Interviews section to expanded', () => {
      expect(component.sectionExpanded.interviews).toBeTrue();
    });

    it('should collapse the section on toggleSection', () => {
      component.toggleSection('interviews');
      expect(component.sectionExpanded.interviews).toBeFalse();
    });

    it('should re-expand the section on a second toggleSection', () => {
      component.toggleSection('interviews');
      component.toggleSection('interviews');
      expect(component.sectionExpanded.interviews).toBeTrue();
    });

    it('should render the Interviews grid while the section is expanded', () => {
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('cm-eh-expandable-grid')).not.toBeNull();
    });

    // Mutates before the single detectChanges(): the component uses push change detection, so a
    // post-render mutation trips NG0100 instead of re-rendering.
    it('should remove the Interviews grid while the section is collapsed', () => {
      component.sectionExpanded.interviews = false;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('cm-eh-expandable-grid')).toBeNull();
    });

    it('should collapse the section when its header is clicked', () => {
      fixture.detectChanges();

      (fixture.nativeElement.querySelector('.eh-section-header') as HTMLElement).click();

      expect(component.sectionExpanded.interviews).toBeFalse();
    });

    it('should point the chevron up while expanded', () => {
      fixture.detectChanges();

      expect(chevronName()).toEqual('si-chevron-up');
    });

    it('should point the chevron down while collapsed', () => {
      component.sectionExpanded.interviews = false;
      fixture.detectChanges();

      expect(chevronName()).toEqual('si-chevron-down');
    });
  });

  /** The `name` the section chevron is currently rendering. `sympl-icon` is an Alloy custom element, so
   *  Angular writes `[name]` as a DOM property rather than an attribute. */
  function chevronName(): string {
    const icon = fixture.nativeElement.querySelector('.eh-section-header sympl-icon') as Element;
    return (icon as unknown as { name?: string }).name ?? icon.getAttribute('name') ?? '';
  }
});
