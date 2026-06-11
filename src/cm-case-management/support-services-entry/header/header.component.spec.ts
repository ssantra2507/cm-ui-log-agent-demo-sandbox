import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { HeaderComponent} from './header.component';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { HelpService } from 'src/cm-help/service/help.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { of } from 'rxjs';
import {
  AuthService,
  CoreService as ApiCoreService,
  DocumentListService,
  DocumentViewerService,
  EncounterService,
  HCMService,
  HomeService,
  MidasFunctions,
  PatientService as ApiPatientService,
  WorklistService,
} from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { AuthenticationService } from 'src/cm-services/public-api';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let fb: UntypedFormBuilder;
  let helpService: jasmine.SpyObj<HelpService>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    helpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    await TestBed.configureTestingModule({
      imports: [HeaderComponent, ToastrModule.forRoot(), NgIdleKeepaliveModule.forRoot(), HttpClientTestingModule],
      providers: [
        { provide: HelpService, useValue: helpService },
        DocumentViewerService,
        DocumentListService,
        ApiCoreService,
        AuthService,
        AuthenticationService,
        ApiPatientService,
        HomeService,
        WorklistService,
        HCMService,
        EncounterService,
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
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

  describe('default values', () => {
    it('should have functionCode as URSE', () => {
      expect(component.functionCode).toBe(MidasFunctions.URSE);
    });

    it('should have isDirty as false by default', () => {
      expect(component.isDirty).toBeFalse();
    });

    it('should have items with one entry for view support entries', () => {
      expect(component.items.length).toBe(1);
      expect(component.items[0].text).toBe('View support entries');
    });

    it('should have showEntry as false by default', () => {
      expect(component['showEntry']).toBeFalse();
    });
  });

  describe('supportServicesHistory', () => {
    it('should toggle showEntry from false to true', () => {
      component['showEntry'] = false;
      component.supportServicesHistory();
      expect(component['showEntry']).toBeTrue();
    });

    it('should toggle showEntry from true to false', () => {
      component['showEntry'] = true;
      component.supportServicesHistory();
      expect(component['showEntry']).toBeFalse();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with HCMSupportServices', () => {
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('HCMSupportServices');
    });
  });

  describe('sendEpisode', () => {
    it('should toggle showEntry and emit getEpisode', () => {
      const emitSpy = spyOn(component.getEpisode, 'emit');
      component['showEntry'] = false;
      component.sendEpisode({ OID: 123 });
      expect(component['showEntry']).toBeTrue();
      expect(emitSpy).toHaveBeenCalled();
    });
  });

  describe('loadReview', () => {
    it('should emit loadEpisode and set showEntry to false', () => {
      const emitSpy = spyOn(component.loadEpisode, 'emit');
      component['showEntry'] = true;
      component['loadReview']({ action: 'EpisodeChanged', selectedEpisodeOID: 5 });
      expect(emitSpy).toHaveBeenCalled();
      expect(component['showEntry']).toBeFalse();
    });
  });

  describe('checkFormValidity', () => {
    it('should emit isFormValid with the event string', () => {
      const emitSpy = spyOn(component.isFormValid, 'emit');
      component.checkFormValidity('singleDocument');
      expect(emitSpy).toHaveBeenCalledWith('singleDocument');
    });

    it('should emit isFormValid with groupDocument', () => {
      const emitSpy = spyOn(component.isFormValid, 'emit');
      component.checkFormValidity('groupDocument');
      expect(emitSpy).toHaveBeenCalledWith('groupDocument');
    });
  });

  describe('documentListToast', () => {
    it('should emit documentListToastEmitter', () => {
      const emitSpy = spyOn(component.documentListToastEmitter, 'emit');
      component.documentListToast();
      expect(emitSpy).toHaveBeenCalled();
    });
  });

  describe('onResize', () => {
    it('should set isPortrait to true when max-width matches', () => {
      const breakpointObserver = TestBed.inject(BreakpointObserver);
      spyOn(breakpointObserver, 'observe').and.returnValue(
        of({ matches: true, breakpoints: {} } as BreakpointState)
      );
      component.onResize();
      expect(component.isPortrait).toBeTrue();
    });

    it('should set isPortrait to false when max-width does not match', () => {
      const breakpointObserver = TestBed.inject(BreakpointObserver);
      spyOn(breakpointObserver, 'observe').and.returnValue(
        of({ matches: false, breakpoints: {} } as BreakpointState)
      );
      component.onResize();
      expect(component.isPortrait).toBeFalse();
    });
  });
});
