import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService, RiskService, EmployeeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService, EmployeeHealthService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { InjuriesTabComponent } from './injuries-tab.component';

describe('InjuriesTabComponent', () => {
  let component: InjuriesTabComponent;
  let fixture: ComponentFixture<InjuriesTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        InjuriesTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        FormBuilder,
        HomeService,
        CoreService,
        ApiCoreService,
        AuthService,
        AuthenticationService,
        CMValidators,
        RiskService,
        EmployeeService,
        EmployeeHealthService,
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(InjuriesTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      Injuries: fb.array([]),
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

  describe('INITIAL STATE', () => {
    // the tri-state Witness/Manager-Notified/Needed-to-leave/Medical-treatment selects share this option list
    it('should expose the YES/NO/UNKNOWN tri-state options for the injury detail selects', () => {
      expect(component.triStateOptions).toEqual(['YES', 'NO', 'UNKNOWN']);
    });
  });

  // verifies injuryRowBuilder (bound row-factory passed into the expandable grid) produces a fresh
  // Injuries row with the 2 legacy detail fields + the 8 former "More"-popup fields
  describe('injuryRowBuilder', () => {
    it('should build a fresh Injuries row group with the full detail-field shape', () => {
      const row = component.injuryRowBuilder();

      expect(row.get('Event')).toBeTruthy();
      expect(row.get('AnatomicSite')).toBeTruthy();
      expect(row.get('EventLocation')).toBeTruthy();
      expect(row.get('WitnesstoEvent')).toBeTruthy();
      expect(row.get('ManagerNotified')).toBeTruthy();
      expect(row.get('ManagerName')).toBeTruthy();
      expect(row.get('NeededToLeaveWork')).toBeTruthy();
      expect(row.get('MedicalTreatmentNecessary')).toBeTruthy();
      expect(row.get('Location')).toBeTruthy();
      expect(row.get('EventNo')).toBeTruthy();
    });

    it('should build a new, independent group instance on each call', () => {
      const first = component.injuryRowBuilder();
      const second = component.injuryRowBuilder();

      expect(first).not.toBe(second);
    });

    it('should default the tri-state fields to empty string (unselected)', () => {
      const row = component.injuryRowBuilder();

      expect(row.get('WitnesstoEvent').value).toEqual('');
      expect(row.get('ManagerNotified').value).toEqual('');
      expect(row.get('NeededToLeaveWork').value).toEqual('');
      expect(row.get('MedicalTreatmentNecessary').value).toEqual('');
    });
  });
});
