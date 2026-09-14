import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError, Subject } from 'rxjs';
import { PatientDataLoadComponent } from './patient-data-load.component';
import { SystemManagerService, PatientDataInterface } from 'src/cm-services/system-manager/system-manager.service';

describe('PatientDataLoadComponent', () => {
  let component: PatientDataLoadComponent;
  let fixture: ComponentFixture<PatientDataLoadComponent>;
  let mockSystemManagerService: jasmine.SpyObj<SystemManagerService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;

  const mockInterfaces: PatientDataInterface[] = [
    { OID: 1, Name: 'ADT Interface', Code: 'ADT', SuggestedFilename: 'adt.txt' },
    { OID: 2, Name: 'Lab Interface', Code: 'LAB', SuggestedFilename: 'lab.txt' },
    { OID: 3, Name: 'Pharmacy Interface', Code: 'RX', SuggestedFilename: 'rx.txt' },
  ];

  beforeEach(async () => {
    mockSystemManagerService = jasmine.createSpyObj('SystemManagerService', ['getPatientDataInterfaces']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);

    // Set up default modal reference with onHide observable
    const mockModalRef = {
      content: { loadCompleted: false },
      onHide: new Subject<any>(),
    };
    mockModalService.show.and.returnValue(mockModalRef as any);

    mockSystemManagerService.getPatientDataInterfaces.and.returnValue(of(mockInterfaces));

    await TestBed.configureTestingModule({
      imports: [PatientDataLoadComponent],
      providers: [
        { provide: SystemManagerService, useValue: mockSystemManagerService },
        { provide: BsModalService, useValue: mockModalService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(PatientDataLoadComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should initialize with empty interfaces array', () => {
      expect(component.interfaces).toEqual([]);
    });

    it('should initialize with empty searchFilter', () => {
      expect(component.searchFilter).toBe('');
    });

    it('should initialize with isLoading false', () => {
      expect(component.isLoading).toBe(false);
    });
  });

  describe('ngOnInit', () => {
    it('should load interfaces on init', () => {
      fixture.detectChanges();
      expect(mockSystemManagerService.getPatientDataInterfaces).toHaveBeenCalled();
    });

    it('should set interfaces on successful load', () => {
      fixture.detectChanges();
      expect(component.interfaces).toEqual(mockInterfaces);
      expect(component.isLoading).toBeFalse();
    });

    it('should handle null interfaces response', () => {
      mockSystemManagerService.getPatientDataInterfaces.and.returnValue(of(null));
      fixture.detectChanges();
      expect(component.interfaces).toEqual([]);
      expect(component.isLoading).toBeFalse();
    });

    it('should handle load error', () => {
      mockSystemManagerService.getPatientDataInterfaces.and.returnValue(
        throwError(() => new Error('Load error'))
      );
      fixture.detectChanges();
      expect(component.interfaces).toEqual([]);
      expect(component.isLoading).toBeFalse();
    });
  });

  describe('filteredInterfaces getter', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should return all interfaces when search filter is empty', () => {
      component.searchFilter = '';
      expect(component.filteredInterfaces).toEqual(mockInterfaces);
    });

    it('should return all interfaces when search filter is whitespace', () => {
      component.searchFilter = '   ';
      expect(component.filteredInterfaces).toEqual(mockInterfaces);
    });

    it('should filter interfaces by name case-insensitively', () => {
      component.searchFilter = 'adt';
      const result = component.filteredInterfaces;
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('ADT Interface');
    });

    it('should filter with uppercase search term', () => {
      component.searchFilter = 'LAB';
      const result = component.filteredInterfaces;
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Lab Interface');
    });

    it('should filter with partial name match', () => {
      component.searchFilter = 'pharm';
      const result = component.filteredInterfaces;
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Pharmacy Interface');
    });

    it('should return empty array when no matches found', () => {
      component.searchFilter = 'xyz';
      expect(component.filteredInterfaces).toEqual([]);
    });

    it('should handle interfaces with undefined Name', () => {
      component.interfaces = [{ OID: 99, Name: undefined, Code: 'TEST', SuggestedFilename: '' }];
      component.searchFilter = 'test';
      expect(component.filteredInterfaces).toEqual([]);
    });
  });

  describe('upload', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should return early when interface is null', () => {
      component.upload(null);
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should return early when interface OID is 0', () => {
      component.upload({ OID: 0, Name: 'Test', Code: 'T', SuggestedFilename: '' });
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should open modal with correct interface OID and name', () => {
      const intf = mockInterfaces[0];
      component.upload(intf);
      expect(mockModalService.show).toHaveBeenCalled();
      const callArgs = mockModalService.show.calls.argsFor(0);
      const initialState = callArgs[1].initialState as any;
      expect(initialState.interfaceTypeOID).toBe(intf.OID);
      expect(initialState.interfaceName).toBe(intf.Name);
    });

    it('should provide onDataSaved callback that emits dataSaved event', () => {
      const intf = mockInterfaces[1];
      spyOn(component.dataSaved, 'emit');
      component.upload(intf);
      const callArgs = mockModalService.show.calls.argsFor(0);
      const initialState = callArgs[1].initialState as any;
      const onDataSaved = initialState.onDataSaved;
      onDataSaved();
      expect(component.dataSaved.emit).toHaveBeenCalled();
    });

    it('should set correct modal class', () => {
      component.upload(mockInterfaces[0]);
      const callArgs = mockModalService.show.calls.argsFor(0);
      expect(callArgs[1].class).toBe('patient-data-upload-modal');
    });

    it('should reload interfaces on modal hide if loadCompleted', (done) => {
      spyOn<any>(component, 'loadInterfaces');
      const onHideSubject = new Subject<any>();
      const modalRef: any = {
        content: { loadCompleted: true },
        onHide: onHideSubject.asObservable()
      };
      mockModalService.show.and.returnValue(modalRef);

      component.upload(mockInterfaces[0]);

      // Simulate modal hide
      onHideSubject.next(null);

      // Give async operations time to complete
      setTimeout(() => {
        expect(component['loadInterfaces']).toHaveBeenCalled();
        done();
      }, 0);
    });
  });

  describe('trackByOID', () => {
    it('should return the OID of the interface', () => {
      const intf = mockInterfaces[0];
      expect(component.trackByOID(0, intf)).toBe(intf.OID);
    });

    it('should return same OID regardless of position', () => {
      const intf = mockInterfaces[1];
      expect(component.trackByOID(0, intf)).toBe(intf.OID);
      expect(component.trackByOID(99, intf)).toBe(intf.OID);
    });
  });
});
