import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { HeaderComponent } from './header.component';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HelpService } from 'src/cm-help/service/help.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService, DocumentViewerService, DocumentListService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { ModuleInfo } from 'src/cm-model/documen-generate';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    await TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, HeaderComponent, CmCoreModule, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot()],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        UntypedFormBuilder,
        BsModalService,
        { provide: HelpService, useValue: mockHelpService },
        HomeService,
        CoreService,
        ApiCoreService,
        AuthService,
        AuthenticationService,
        DocumentViewerService,
        DocumentListService,
        Router,
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ PatientOID: '1', EncounterOID: '1' }) } } },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have showReview as false', () => {
      expect(component['showReview']).toBeFalse();
    });

    it('should have attachModalRef undefined', () => {
      expect(component['attachModalRef']).toBeUndefined();
    });

    it('should have items array with one Review history entry', () => {
      expect(component.items).toBeDefined();
      expect(component.items.length).toBe(1);
      expect(component.items[0].key).toBe('1');
      expect(component.items[0].text).toBe('Review history');
      expect(component.items[0].icon).toBe('si-history');
    });

    it('should have isInquiry undefined by default', () => {
      expect(component.isInquiry).toBeUndefined();
    });

    it('should have disableFields undefined by default', () => {
      expect(component.disableFields).toBeUndefined();
    });

    it('should have documentLength undefined by default', () => {
      expect(component.documentLength).toBeUndefined();
    });

    it('should have moduleInfo undefined by default', () => {
      expect(component.moduleInfo).toBeUndefined();
    });

    it('should have theForm undefined by default', () => {
      expect(component.theForm).toBeUndefined();
    });

    it('should initialize getEpisode as EventEmitter', () => {
      expect(component.getEpisode).toBeInstanceOf(EventEmitter);
    });

    it('should initialize isFormValid as EventEmitter', () => {
      expect(component.isFormValid).toBeInstanceOf(EventEmitter);
    });

    it('should initialize documentListToastEmitter as EventEmitter', () => {
      expect(component.documentListToastEmitter).toBeInstanceOf(EventEmitter);
    });

    it('should accept theForm input', () => {
      const fb = TestBed.inject(UntypedFormBuilder);
      const form = fb.group({ test: '' });
      component.theForm = form;
      expect(component.theForm).toBe(form);
    });

    it('should accept isInquiry input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should accept disableFields input', () => {
      component.disableFields = true;
      expect(component.disableFields).toBeTrue();
    });

    it('should accept documentLength input', () => {
      component.documentLength = 5;
      expect(component.documentLength).toBe(5);
    });

    it('should accept moduleInfo input', () => {
      const info: ModuleInfo = { functionCode: 'CR', EncounterOID: '1' };
      component.moduleInfo = info;
      expect(component.moduleInfo).toEqual(info);
    });
  });

  describe('reviewHistory', () => {
    it('should toggle showReview from false to true', () => {
      component['showReview'] = false;
      component.reviewHistory();
      expect(component['showReview']).toBeTrue();
    });

    it('should toggle showReview from true to false', () => {
      component['showReview'] = true;
      component.reviewHistory();
      expect(component['showReview']).toBeFalse();
    });
  });

  describe('getDefaultCaseMgmtForm (private)', () => {
    it('should return a FormGroup with a Files FormArray', () => {
      const result = component['getDefaultCaseMgmtForm']();
      expect(result).toBeInstanceOf(UntypedFormGroup);
      expect(result.controls['Files']).toBeDefined();
    });

    it('should have Files array with one default entry', () => {
      const result = component['getDefaultCaseMgmtForm']();
      const filesArray = result.controls['Files'] as any;
      expect(filesArray.length).toBe(1);
    });

    it('should have default File with OID 0 and empty Code and Name', () => {
      const result = component['getDefaultCaseMgmtForm']();
      const filesArray = result.controls['Files'] as any;
      const firstFile = filesArray.at(0).value;
      expect(firstFile.File.OID).toBe(0);
      expect(firstFile.File.Code).toBe('');
      expect(firstFile.File.Name).toBe('');
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with correct key', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('HCMConcurrentReview_HCMReview');
    });

    it('should handle null helpService safely via optional chaining', () => {
      component['helpService'] = null;
      expect(() => component.loadHelpDocument()).not.toThrow();
    });
  });

  describe('sendEpisode', () => {
    it('should toggle showReview and emit getEpisode with the episode', () => {
      component['showReview'] = false;
      const emitSpy = spyOn(component.getEpisode, 'emit');
      const episode = 'test-episode';

      component.sendEpisode(episode);

      expect(component['showReview']).toBeTrue();
      expect(emitSpy).toHaveBeenCalledWith(episode as any);
    });

    it('should emit with null episode', () => {
      const emitSpy = spyOn(component.getEpisode, 'emit');
      component.sendEpisode(null);
      expect(emitSpy).toHaveBeenCalledWith(null as any);
    });

    it('should emit with undefined episode', () => {
      const emitSpy = spyOn(component.getEpisode, 'emit');
      component.sendEpisode(undefined);
      expect(emitSpy).toHaveBeenCalledWith(undefined as any);
    });
  });

  describe('checkFormValidity', () => {
    it('should emit isFormValid with the event string', () => {
      const emitSpy = spyOn(component.isFormValid, 'emit');
      component.checkFormValidity('singledocument');
      expect(emitSpy).toHaveBeenCalledWith('singledocument');
    });

    it('should emit isFormValid with groupDocument', () => {
      const emitSpy = spyOn(component.isFormValid, 'emit');
      component.checkFormValidity('groupDocument');
      expect(emitSpy).toHaveBeenCalledWith('groupDocument');
    });

    it('should emit isFormValid with empty string', () => {
      const emitSpy = spyOn(component.isFormValid, 'emit');
      component.checkFormValidity('');
      expect(emitSpy).toHaveBeenCalledWith('');
    });
  });

  describe('documentListToast', () => {
    it('should emit documentListToastEmitter', () => {
      const emitSpy = spyOn(component.documentListToastEmitter, 'emit');
      component.documentListToast();
      expect(emitSpy).toHaveBeenCalled();
    });
  });
});
