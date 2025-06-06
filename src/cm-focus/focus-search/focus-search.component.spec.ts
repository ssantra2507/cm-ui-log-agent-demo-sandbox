import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FocusSearchComponent } from './focus-search.component';
import { ActivatedRoute, Router } from '@angular/router';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { HelpService } from 'projects/cm-midas-api/api/help.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HttpClient, HttpHandler } from '@angular/common/http';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { ToastrService } from 'ngx-toastr';
import { AuthService } from 'projects/cm-midas-api';
import { of } from 'rxjs';

describe('FocusSearchComponent', () => {
  let component: FocusSearchComponent;
  let fixture: ComponentFixture<FocusSearchComponent>;
  let helpService: HelpService;
  const paramMapSpy = jasmine.createSpyObj('ParamMap', ['get']);
  paramMapSpy.get.and.returnValue('123');
  const fakeActivatedRoute = {
    snapshot: { paramMap: paramMapSpy },
  } as ActivatedRoute;
  const mockDictResponse = {
    Results: {
      Dict: [{ id: 1, name: 'Test Dict Entry' }],
    },
  };

  const mockDictService = {
    getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of(mockDictResponse)),
  };
  const mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
  const DictionaryS = {} as DictionaryService;
  const Help = {} as HelpService;
  let routerSpy: jasmine.SpyObj<Router>;

  class MockToastrService {
    success = jasmine.createSpy('success');
    error = jasmine.createSpy('error');
    warning = jasmine.createSpy('warning');
    info = jasmine.createSpy('info');
  }
  const mockParamMap = jasmine.createSpyObj('ParamMap', ['get']);
  mockParamMap.get.and.returnValue('456');
  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    await TestBed.configureTestingModule({
      imports: [FocusSearchComponent],
      providers: [
        { provide: ActivatedRoute, useValue: fakeActivatedRoute },
        { provide: DictionaryService, useValue: DictionaryS },
        { provide: HelpService, useValue: Help },
        { provide: ToastrService, useClass: MockToastrService },
        { provide: Router, useValue: routerSpy },
        CoreService,
        HelpService,
        BsModalService,
        HttpClient,
        HttpHandler,
        Idle,
        IdleExpiry,
        Keepalive,
        AuthService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FocusSearchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    component.rowDatas;
    //  dictServiceSpy = TestBed.inject(DictionaryService) as jasmine.SpyObj<DictionaryService>;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call initializePageTracking with route parameters', () => {
    spyOn(component, 'initializePageTracking');

    component.ngOnInit(); // triggers the method

    expect(component.initializePageTracking).toHaveBeenCalledWith({
      FunctionCode: 'FUNC123',
      EncounterOID: 'ENC456',
      PatientOID: 'PAT789',
      FormOID: 'FORM001',
      EpisodeOID: 'EPI002',
    });
    component.loadDictionaryData();
  });
  it('should call purgeSelf and navigate to the return route', () => {
    // Arrange
    spyOn(component, 'purgeSelf');
    spyOn(component, 'getReturnRoute').and.returnValue('/home');

    // Act
    component.closeForm();

    // Assert
    expect(component.purgeSelf).toHaveBeenCalled();
    expect(component.getReturnRoute).toHaveBeenCalled();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/home']);
  });

  it('should call getDictionary and set rowDatas', () => {
    component.loadDictionaryData();

    expect(mockDictService.getDictionary).toHaveBeenCalledWith('TestDict', undefined);
    expect(component.rowDatas).toEqual([{ id: 1, name: 'Test Dict Entry' }]);
  });

  describe(`initializePageTracking`, () => {
    it(`should update open items tabs, gather data from session, and set up local variables`, () => {
      // Arrange
      const parameters = {
        FunctionCode: 'TEST',
        EncounterOID: 1,
        PatientOID: 1,
        FormOID: 1,
        EpisodeOID: 1,
      };
      spyOn(component, 'getStoredData').and.callFake(() => {
        return {
          rowDatas: '',
        };
      });
      spyOn(component, 'getOrInitializePill').and.callFake(() => true);
      const GetOrInitializePillSpy = spyOn(component, 'getOrInitializePill').and.callFake(() => null);

      // Act
      component.initializePageTracking(parameters);

      // Assert
      expect(GetOrInitializePillSpy).toHaveBeenCalled();
    });
  });

  it('should call loadHelpDocument with correct key', () => {
    component.loadHelpDocument();

    expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Functions_FocusEntry');
  });
});
