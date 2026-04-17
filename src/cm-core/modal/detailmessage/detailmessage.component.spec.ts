import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { DetailMessageComponent } from './detailmessage.component';
import { CoreService } from 'src/cm-services/core/core.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { QMService } from 'src/cm-services/public-api';

describe('DetailMessageComponent', () => {
  let component: DetailMessageComponent;
  let fixture: ComponentFixture<DetailMessageComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;
  let mockCoreService: jasmine.SpyObj<CoreService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockQMService: jasmine.SpyObj<QMService>;

  beforeEach(async () => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    mockCoreService = jasmine.createSpyObj('CoreService', ['loadPayerRequirement']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockQMService = jasmine.createSpyObj('QMService', ['getAppropCriteria'], { isSurgeOID: true });

    await TestBed.configureTestingModule({
      declarations: [DetailMessageComponent],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: CoreService, useValue: mockCoreService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: QMService, useValue: mockQMService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DetailMessageComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should load payer information when purpose is Payer', () => {
      component.purpose = 'Payer';
      component.dictionaryEntry = { OID: 3, Name: 'Signa Health Plan' };
      component.patientOID = 1;
      mockCoreService.loadPayerRequirement.and.returnValue(of({ Requirements: 'Some requirements' }));

      component.ngOnInit();

      expect(component.title).toBe('Payer Info for Signa Health Plan');
      expect(component.detailText).toBe('Some requirements');
    });

    it('should set error text when dictionaryEntry is null for Payer purpose', () => {
      component.purpose = 'Payer';
      component.dictionaryEntry = null;

      component.ngOnInit();

      expect(component.detailText).toBe('Failed to load payer information.');
    });

    it('should handle payer API error', () => {
      component.purpose = 'Payer';
      component.dictionaryEntry = { OID: 3, Name: 'Test' };
      component.patientOID = 1;
      mockCoreService.loadPayerRequirement.and.returnValue(throwError(() => new Error('fail')));

      component.ngOnInit();

      expect(component.detailText).toBe('Failed to load payer information.');
    });

    it('should handle payer response without Requirements', () => {
      component.purpose = 'Payer';
      component.dictionaryEntry = { OID: 3, Name: 'Test' };
      component.patientOID = 1;
      mockCoreService.loadPayerRequirement.and.returnValue(of({}));

      component.ngOnInit();

      expect(component.detailText).toBe('');
    });

    it('should load procedure information when purpose is ProcedureCriteria', () => {
      component.purpose = 'ProcedureCriteria';
      component.iSurgOID = 123;
      mockQMService.getAppropCriteria.and.returnValue(of('Procedure details'));

      component.ngOnInit();

      expect(component.title).toBe('Procedure Criteria');
      expect(component.detailText).toBe('Procedure details');
    });

    it('should handle procedure API error', () => {
      component.purpose = 'ProcedureCriteria';
      component.iSurgOID = 123;
      mockQMService.getAppropCriteria.and.returnValue(throwError(() => new Error('fail')));

      component.ngOnInit();

      expect(component.detailText).toBe('Failed to load procedure information.');
    });

    it('should handle procedure response that is falsy', () => {
      component.purpose = 'ProcedureCriteria';
      component.iSurgOID = 123;
      mockQMService.getAppropCriteria.and.returnValue(of(null));

      component.ngOnInit();

      expect(component.detailText).toBe('');
    });

    it('should not load procedure when isSurgeOID is falsy', () => {
      Object.defineProperty(mockQMService, 'isSurgeOID', { get: () => false });
      component.purpose = 'ProcedureCriteria';
      component.iSurgOID = 123;

      component.ngOnInit();

      expect(mockQMService.getAppropCriteria).not.toHaveBeenCalled();
    });

    it('should do nothing for unknown purpose', () => {
      component.purpose = 'Unknown';

      component.ngOnInit();

      expect(mockCoreService.loadPayerRequirement).not.toHaveBeenCalled();
      expect(mockQMService.getAppropCriteria).not.toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('should hide the modal', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });
});
