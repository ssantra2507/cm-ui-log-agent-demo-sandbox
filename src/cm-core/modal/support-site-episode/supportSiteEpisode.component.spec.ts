import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService, FocusService, HelpService, RDEService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthenticationService, LockingService, OpenitemsService } from 'src/cm-services/public-api';
import { TableModule } from 'primeng/table';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { SupportSiteEpisodeselectComponent } from './supportSiteEpisode.component';

describe('SupportSiteEpisodeselectComponent', () => {
  let component: SupportSiteEpisodeselectComponent;
  let modalRef: BsModalRef;
  let fixture: ComponentFixture<SupportSiteEpisodeselectComponent>;
  let authService: AuthenticationService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SupportSiteEpisodeselectComponent],
      imports: [
        NgIdleKeepaliveModule.forRoot(),
        HttpClientTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        ReactiveFormsModule,
        TableModule,
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        HelpService,
        AuthenticationService,
        AuthService,
        OpenitemsService,
        LockingService,
        CoreService,
        BsModalService,
        RDEService,
        FocusService,
        CMValidators,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SupportSiteEpisodeselectComponent);
    component = fixture.componentInstance;
    modalRef = TestBed.inject(BsModalRef);
    authService = TestBed.inject(AuthenticationService);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set isInquiryMode to true when function code is a view function', () => {
      spyOn(authService.cmFunctions, 'getViewFunctions').and.returnValue(['FCI', 'FCIS'] as any);
      component.functionCode = 'FCI';

      component.ngOnInit();

      expect(component.isInquiryMode).toBeTrue();
      expect(component.selectTitle).toBe('Open an existing support entry');
    });

    it('should set isInquiryMode to false when function code is not a view function', () => {
      spyOn(authService.cmFunctions, 'getViewFunctions').and.returnValue(['FCI']);
      component.functionCode = 'FEE';

      component.ngOnInit();

      expect(component.isInquiryMode).toBeFalse();
      expect(component.selectTitle).toBe('Open an existing support entry or add new entry.');
    });
  });

  describe('ngAfterViewInit', () => {
    it('should auto-select the first episode when episoderesult has items', () => {
      const mockEpisodes = [
        { OID: 1, DateEntered: '01/01/2023', ServiceType: 'Type1' },
        { OID: 2, DateEntered: '01/02/2023', ServiceType: 'Type2' },
      ] as any;
      component.episoderesult = mockEpisodes;

      component.ngAfterViewInit();

      expect(component.selectedepisode).toBe(mockEpisodes[0]);
    });

    it('should not select any episode when episoderesult is empty', () => {
      component.episoderesult = [];
      component.selectedepisode = null;

      component.ngAfterViewInit();

      expect(component.selectedepisode).toBeNull();
    });

    it('should not select any episode when episoderesult is null', () => {
      component.episoderesult = null;
      component.selectedepisode = null;

      component.ngAfterViewInit();

      expect(component.selectedepisode).toBeNull();
    });

    it('should not select any episode when episoderesult is undefined', () => {
      component.episoderesult = undefined;
      component.selectedepisode = null;

      component.ngAfterViewInit();

      expect(component.selectedepisode).toBeNull();
    });

    it('should select the only episode when episoderesult has single item', () => {
      const mockEpisode = { OID: 1, DateEntered: '01/01/2023', ServiceType: 'Type1' } as any;
      component.episoderesult = [mockEpisode];

      component.ngAfterViewInit();

      expect(component.selectedepisode).toBe(mockEpisode);
    });
  });

  describe('close', () => {
    it('should close the form without saving', () => {
      const hideSpy = spyOn(modalRef, 'hide').and.callThrough();

      component.close();

      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe('getModalValue', () => {
    it('should return Name when value is an object', () => {
      const result = component.getModalValue({ Name: 'Test Name', OID: 1 });
      expect(result).toBe('Test Name');
    });

    it('should return the value when it is a string', () => {
      const result = component.getModalValue('Simple String');
      expect(result).toBe('Simple String');
    });

    it('should handle null value', () => {
      const result = component.getModalValue(null);
      expect(result).toBeUndefined();
    });

    it('should handle undefined value', () => {
      const result = component.getModalValue(undefined);
      expect(result).toBeUndefined();
    });
  });

  describe('getPatientInfo', () => {
    it('should return patient name and set encounter label when encounter has start date', () => {
      component.patient = { Name: 'Smith,John', OID: 1 } as any;
      component.encounter = { StartDate: '01/01/2023', OID: 100 } as any;

      const result = component.getPatientInfo();

      expect(result).toBe('Smith,John');
      expect(component.patientLabel).toBe('Smith,John');
      expect(component.encounterLabel).toBe('- Encounter Start 01/01/2023');
    });

    it('should return empty encounter label when encounter start date is Blocked', () => {
      component.patient = { Name: 'Smith,John', OID: 1 } as any;
      component.encounter = { StartDate: 'Blocked', OID: 100 } as any;

      component.getPatientInfo();

      expect(component.encounterLabel).toBe('');
    });

    it('should return empty encounter label when encounter has no start date', () => {
      component.patient = { Name: 'Smith,John', OID: 1 } as any;
      component.encounter = { OID: 100 } as any;

      component.getPatientInfo();

      expect(component.encounterLabel).toBe('');
    });

    it('should handle null encounter', () => {
      component.patient = { Name: 'Smith,John', OID: 1 } as any;
      component.encounter = null;

      component.getPatientInfo();

      expect(component.encounterLabel).toBe('');
    });
  });

  describe('openEpisode', () => {
    it('should close the form after saving', () => {
      component.selectedepisode = { IsSecured: false } as any;
      const hideSpy = spyOn(modalRef, 'hide').and.callThrough();

      component.openEpisode();

      expect(component.formResult).toEqual(component.selectedepisode);
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe('returnPlacement', () => {
    it('should return right for index 0', () => {
      expect(component.returnPlacement(0)).toBe('right');
    });

    it('should return right for index 1', () => {
      expect(component.returnPlacement(1)).toBe('right');
    });

    it('should return top for index 2', () => {
      expect(component.returnPlacement(2)).toBe('top');
    });

    it('should return top for index greater than 1', () => {
      expect(component.returnPlacement(5)).toBe('top');
    });
  });

  describe('getEpisodeTooltip', () => {
    it('should return security message when secured and no lookup allowed', () => {
      component.allowLookup = false;
      const result = component.getEpisodeTooltip(true);
      expect(result).toBe('No security to open this Event');
    });

    it('should return undefined when secured but lookup is allowed', () => {
      component.allowLookup = true;
      const result = component.getEpisodeTooltip(true);
      expect(result).toBeUndefined();
    });

    it('should return undefined when not secured', () => {
      component.allowLookup = false;
      const result = component.getEpisodeTooltip(false);
      expect(result).toBeUndefined();
    });
  });

  describe('getTableHeight', () => {
    it('should return default height when supportSiteEpisodeWrapper is undefined', () => {
      component.supportSiteEpisodeWrapper = undefined;
      expect(component.getTableHeight()).toBe('250px');
    });
  });

  describe('newEpisode', () => {
    it('should return information that a new episode has been selected', () => {
      const hideSpy = spyOn(modalRef, 'hide').and.callThrough();

      component.newEpisode();

      expect(component.formResult).toBe('NEW');
      expect(hideSpy).toHaveBeenCalled();
    });
  });
});
