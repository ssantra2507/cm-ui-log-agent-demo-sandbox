import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DocumentDetailsComponent } from './document-details.component';
import { CoreService, HelpService, AuthService, ReporTrackReportItem } from 'projects/cm-midas-api';
import { Keepalive } from '@ng-idle/keepalive';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Injectable } from '@angular/core';
import { HomeService } from 'src/cm-services/app/home.service';
import { ToastrModule } from 'ngx-toastr';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { HttpResponse } from '@angular/common/http';
import { LocalStorageService } from 'src/cm-services/core/local-storage.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService } from 'src/cm-services/public-api';

@Injectable()
class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== void 0) {
      this.lastDate = value;
    }
    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}

function makeReportItem(overrides: Partial<ReporTrackReportItem>): ReporTrackReportItem {
  return {
    OID: 1,
    DisplayName: '',
    Visible: true,
    X: 0,
    Y: 0,
    Width: 10,
    HasCollection: false,
    HasMethod: false,
    Height: 0,
    WordWrap: false,
    SuppressDuplicates: false,
    OrderBy: 0,
    DisplayOnFirstPageOnly: false,
    DisplayOnLastPageOnly: false,
    AssociatedReportItemOID: 0,
    Justification: 'N',
    ExcelDataType: 0,
    SpecialFormatCode: '',
    Font: 'Courier New',
    FontSize: 10,
    FontStyle: 0,
    FontColor: -16777216,
    Type: 0,
    RightClickCode: '',
    RightClickSourceSchemaTable: '',
    ContainerReportItemOID: 0,
    SectionName: '',
    OrderPrecedence: 0,
    GroupTotalType: 0,
    ItemID: 0,
    DataType: 0,
    FormulaOID: 0,
    TimeAsText: false,
    SortAsYYNbr: false,
    YYNbrFormat: false,
    ...overrides,
  } as any;
}

describe('DocumentDetailsComponent', () => {
  let component: DocumentDetailsComponent;
  let fixture: ComponentFixture<DocumentDetailsComponent>;
  let coreService: jasmine.SpyObj<CoreService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let authService: jasmine.SpyObj<AuthenticationService>;

  const baseData = () => ({
    Report: {
      ReportItems: [],
      Parameters: [],
      ReportStyle: 2,
      Name: 'TEST_DOC',
    },
    Functions: [],
    EnvelopeSize: '',
    EnvelopeHeight: 0,
    EnvelopeWidth: 0,
    ReportType: 'Word Document',
  });

  beforeEach(async () => {
    const coreServiceSpy = jasmine.createSpyObj('CoreService', ['getSiteParameter']);
    coreServiceSpy.getSiteParameter.and.returnValue(of(new HttpResponse({ body: '' })));
    const localStorageSpy = jasmine.createSpyObj('LocalStorageService', ['getItemAsValue', 'setItem']);
    const sessionStorageSpy = jasmine.createSpyObj('SessionStorageService', ['getItemAsValue', 'setItem']);
    const toastSpy = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'genericToast']);
    const authSpy = jasmine.createSpyObj('AuthenticationService', ['getUser', 'getSessionId']);
    authSpy.getUser.and.returnValue({ OID: 123 });
    authSpy.getSessionId.and.returnValue(456);

    await TestBed.configureTestingModule({
      imports: [DocumentDetailsComponent, ToastrModule.forRoot({})],
      providers: [
        { provide: CoreService, useValue: coreServiceSpy },
        { provide: LocalStorageService, useValue: localStorageSpy },
        { provide: SessionStorageService, useValue: sessionStorageSpy },
        { provide: ToastNotificationService, useValue: toastSpy },
        { provide: AuthenticationService, useValue: authSpy },
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        AuthService,
        HomeService,
        HelpService,
        { provide: ActivatedRoute, useValue: {} },
      ],
    }).compileComponents();

    coreService = TestBed.inject(CoreService) as jasmine.SpyObj<CoreService>;
    toastService = TestBed.inject(ToastNotificationService) as jasmine.SpyObj<ToastNotificationService>;
    authService = TestBed.inject(AuthenticationService) as jasmine.SpyObj<AuthenticationService>;
  });

  function createComponent(data: any) {
    fixture = TestBed.createComponent(DocumentDetailsComponent);
    component = fixture.componentInstance;
    component.data = data;
    component.functionCode = 'QAE';
    component.patientOID = '123';
    component.encounterOID = '456';
    fixture.detectChanges();
  }

  afterEach(() => {
    if (fixture) fixture.destroy();
  });

  it('should create', () => {
    createComponent(baseData());
    expect(component).toBeTruthy();
  });

  describe('close', () => {
    it('should hide dictLookupRef', () => {
      createComponent(baseData());
      const hideSpy = spyOn(component.dictLookupRef, 'hide');
      component.close();
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe('loadParameters', () => {
    it('should set empty array when no parameters', () => {
      const data = baseData();
      data.Report.Parameters = [];
      createComponent(data);
      expect(component.formattedParameters).toEqual([]);
    });

    it('should set empty array when parameters is null', () => {
      const data = baseData();
      data.Report.Parameters = null;
      createComponent(data);
      expect(component.formattedParameters).toEqual([]);
    });

    it('should handle EqualTo operator', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'TestField',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          PredicateValues: [{ Name: 'Value1', OID: 10 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      expect(component.formattedParameters.length).toBeGreaterThan(0);
      expect(component.formattedParameters[0].text).toContain('TestField');
      expect(component.formattedParameters[0].text).toContain('Is Equal To');
      expect(component.formattedParameters[0].text).toContain('Value1');
    });

    it('should handle PromptForValues', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'PromptField',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          PromptForValues: true,
        },
      ];
      createComponent(data);
      expect(component.formattedParameters[0].text).toContain('<Ask>');
    });

    it('should handle InList operator with multiple values', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'ListField',
          ParameterType: 'Field',
          Operator: 'InList',
          PredicateValues: [
            { Name: 'Val1', OID: 1 },
            { Name: 'Val2', OID: 2 },
          ],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      // InList pushes the header line plus each value as separate entries
      expect(component.formattedParameters.length).toBe(3);
    });

    it('should handle NotInList operator', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'NotListField',
          ParameterType: 'Field',
          Operator: 'NotInList',
          PredicateValues: [{ Name: 'A', OID: 1 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      expect(component.formattedParameters.length).toBe(2);
    });

    it('should handle Between operator', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'BetweenField',
          ParameterType: 'Field',
          Operator: 'Between',
          PredicateValues: [
            { Name: 'Low', OID: 1 },
            { Name: 'High', OID: 2 },
          ],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      expect(component.formattedParameters[0].text).toContain('Low and High');
    });

    it('should handle NotBetween operator', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'NB',
          ParameterType: 'Field',
          Operator: 'NotBetween',
          PredicateValues: [
            { Name: 'A', OID: 1 },
            { Name: 'B', OID: 2 },
          ],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      expect(component.formattedParameters[0].text).toContain('A and B');
    });

    it('should use OID.toString when Name is missing in predicate values', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'TestField',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          PredicateValues: [{ OID: 99 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      expect(component.formattedParameters[0].text).toContain('99');
    });

    it('should handle ParameterGroup', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 100,
          DisplayName: 'Group1',
          ParameterType: 'ParameterGroup',
          LogicalJoin: 'AND',
        },
        {
          OID: 2,
          DisplayName: 'ChildField',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          ContainerParameterOID: 100,
          PredicateValues: [{ Name: 'Val', OID: 1 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      // Should contain the child field with grouping parentheses
      const allText = component.formattedParameters.map((p) => p.text).join(' ');
      expect(allText).toContain('ChildField');
    });

    it('should handle nested ParameterGroups (two groups in a row)', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 100,
          DisplayName: 'Group1',
          ParameterType: 'ParameterGroup',
          LogicalJoin: 'AND',
        },
        {
          OID: 2,
          DisplayName: 'Field1',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          ContainerParameterOID: 100,
          PredicateValues: [{ Name: 'V1', OID: 1 }],
          PromptForValues: false,
        },
        {
          OID: 200,
          DisplayName: 'Group2',
          ParameterType: 'ParameterGroup',
          LogicalJoin: 'OR',
        },
        {
          OID: 3,
          DisplayName: 'Field2',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          ContainerParameterOID: 200,
          PredicateValues: [{ Name: 'V2', OID: 2 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      const allText = component.formattedParameters.map((p) => p.text).join(' ');
      expect(allText).toContain('Field1');
      expect(allText).toContain('Field2');
    });

    it('should handle unknown operator', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'TestField',
          ParameterType: 'Field',
          Operator: 'CustomOp',
          PredicateValues: [],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      expect(component.formattedParameters[0].text).toContain('CustomOp');
    });

    it('should handle parameter leaving parent group (ContainerParameterOID mismatch)', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 100,
          DisplayName: 'Group1',
          ParameterType: 'ParameterGroup',
          LogicalJoin: 'AND',
        },
        {
          OID: 2,
          DisplayName: 'OutsideField',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          ContainerParameterOID: 999, // mismatch
          PredicateValues: [{ Name: 'V', OID: 1 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      const allText = component.formattedParameters.map((p) => p.text).join(' ');
      expect(allText).toContain('OutsideField');
    });

    it('should append closing paren to last formatted param when leaving group with existing params (line 168)', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 100,
          DisplayName: 'Group1',
          ParameterType: 'ParameterGroup',
          LogicalJoin: 'AND',
        },
        {
          OID: 2,
          DisplayName: 'InGroupField',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          ContainerParameterOID: 100,
          PredicateValues: [{ Name: 'V1', OID: 1 }],
          PromptForValues: false,
          LogicalJoin: 'AND',
        },
        {
          OID: 3,
          DisplayName: 'OutsideField',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          ContainerParameterOID: 999, // mismatch with Group1 OID
          PredicateValues: [{ Name: 'V2', OID: 2 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      const allText = component.formattedParameters.map((p) => p.text).join(' ');
      expect(allText).toContain(')');
      expect(allText).toContain('OutsideField');
    });

    it('should handle logical joins between non-grouped parameters (line 238)', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'Field1',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          PredicateValues: [{ Name: 'Val1', OID: 1 }],
          PromptForValues: false,
          LogicalJoin: 'AND',
        },
        {
          OID: 2,
          DisplayName: 'Field2',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          PredicateValues: [{ Name: 'Val2', OID: 2 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      const allText = component.formattedParameters.map((p) => p.text).join(' ');
      expect(allText).toContain('Field1');
      expect(allText).toContain('Field2');
    });
  });

  describe('buildLegacySourceString', () => {
    it('should return empty string for null', () => {
      createComponent(baseData());
      expect(component.buildLegacySourceString(null)).toBe('');
    });

    it('should return empty string for empty array', () => {
      createComponent(baseData());
      expect(component.buildLegacySourceString([])).toBe('');
    });

    it('should return first element for single-item array', () => {
      createComponent(baseData());
      expect(component.buildLegacySourceString(['CSQL.Table.Field'])).toBe('CSQL.Table.Field');
    });

    it('should join multiple elements with @ and last part of each', () => {
      createComponent(baseData());
      const result = component.buildLegacySourceString(['CSQL.QualityManagement.Patient', 'CSQL.Patient.Name']);
      expect(result).toBe('CSQL.QualityManagement.Patient@Name');
    });

    it('should handle multiple source elements', () => {
      createComponent(baseData());
      const result = component.buildLegacySourceString(['A.B.C', 'D.E.F', 'G.H.I']);
      expect(result).toBe('A.B.C@F@I');
    });
  });

  describe('processReportSections', () => {
    it('should categorize document fields (regular name)', () => {
      createComponent(baseData());
      const items = [makeReportItem({ DisplayName: 'PatientName', Type: 0 })];
      const result = component.processReportSections(items);
      expect(result.documentFields.length).toBeGreaterThan(0);
    });

    it('should add (Formula Field) suffix for FormulaField type', () => {
      createComponent(baseData());
      const items = [makeReportItem({ DisplayName: 'CalcField', Type: 1 })];
      const result = component.processReportSections(items);
      expect(result.documentFields[0].field).toContain('(Formula Field)');
    });

    it('should add (Special Field) suffix for special field types', () => {
      createComponent(baseData());
      // Type 10 = SpecialFieldPrintDate
      const items = [makeReportItem({ DisplayName: 'PrintDate', Type: 10 })];
      const result = component.processReportSections(items);
      expect(result.documentFields[0].field).toContain('(Special Field)');
    });

    it('should add source data for SQLDataField with SourceData', () => {
      createComponent(baseData());
      const items = [
        makeReportItem({
          DisplayName: 'SQLField',
          Type: 0,
          SourceData: ['CSQL.Table.Field'],
        }),
      ];
      const result = component.processReportSections(items);
      expect(result.documentFields.length).toBe(2);
      expect(result.documentFields[1].field).toContain('CSQL.Table.Field');
    });

    it('should not duplicate document fields with same name', () => {
      createComponent(baseData());
      const items = [
        makeReportItem({ DisplayName: 'Dupe', Type: 0 }),
        makeReportItem({ DisplayName: 'Dupe', Type: 0 }),
      ];
      const result = component.processReportSections(items);
      expect(result.documentFields.length).toBe(1);
    });

    it('should categorize EMailSend_ fields', () => {
      createComponent(baseData());
      const items = [makeReportItem({ DisplayName: 'EMailSend_Recipient', Type: 0 })];
      const result = component.processReportSections(items);
      expect(result.emailFields.length).toBeGreaterThan(0);
      expect(result.emailFields[0].field).toContain('Recipient');
    });

    it('should categorize EMailSend_ FormulaField', () => {
      createComponent(baseData());
      const items = [makeReportItem({ DisplayName: 'EMailSend_Calc', Type: 1 })];
      const result = component.processReportSections(items);
      expect(result.emailFields[0].field).toContain('(Formula Field)');
    });

    it('should add source for EMailSend_ SQLDataField', () => {
      createComponent(baseData());
      const items = [
        makeReportItem({
          DisplayName: 'EMailSend_Field',
          Type: 0,
          SourceData: ['CSQL.T.F'],
        }),
      ];
      const result = component.processReportSections(items);
      expect(result.emailFields.length).toBe(2);
    });

    it('should categorize FaxSend_ fields', () => {
      createComponent(baseData());
      const items = [makeReportItem({ DisplayName: 'FaxSend_12345', Type: 0 })];
      const result = component.processReportSections(items);
      expect(result.faxFields.length).toBeGreaterThan(0);
      expect(result.faxFields[0].field).toContain('Fax No.:');
    });

    it('should categorize FaxSendTo_ fields', () => {
      createComponent(baseData());
      const items = [makeReportItem({ DisplayName: 'FaxSendTo_Person', Type: 0 })];
      const result = component.processReportSections(items);
      expect(result.faxFields.length).toBeGreaterThan(0);
      expect(result.faxFields[0].field).toContain('To:');
    });

    it('should categorize SendFormat_ fields', () => {
      createComponent(baseData());
      const items = [makeReportItem({ DisplayName: 'SendFormat_PDF', Type: 0 })];
      const result = component.processReportSections(items);
      expect(result.sendFormatFields.length).toBeGreaterThan(0);
      expect(result.sendFormatFields[0].field).toContain('PDF');
    });

    it('should add source for SendFormat_ SQLDataField', () => {
      createComponent(baseData());
      const items = [
        makeReportItem({
          DisplayName: 'SendFormat_Type',
          Type: 0,
          SourceData: ['CSQL.T.F'],
        }),
      ];
      const result = component.processReportSections(items);
      expect(result.sendFormatFields.length).toBe(2);
    });

    it('should handle FaxSend_ FormulaField', () => {
      createComponent(baseData());
      const items = [makeReportItem({ DisplayName: 'FaxSend_Num', Type: 1 })];
      const result = component.processReportSections(items);
      expect(result.faxFields[0].field).toContain('(Formula Field)');
    });

    it('should handle FaxSendTo_ FormulaField', () => {
      createComponent(baseData());
      const items = [makeReportItem({ DisplayName: 'FaxSendTo_Person', Type: 1 })];
      const result = component.processReportSections(items);
      expect(result.faxFields[0].field).toContain('(Formula Field)');
    });

    it('should handle FaxSend_ with SourceData', () => {
      createComponent(baseData());
      const items = [
        makeReportItem({
          DisplayName: 'FaxSend_Num',
          Type: 0,
          SourceData: ['CSQL.T.F'],
        }),
      ];
      const result = component.processReportSections(items);
      expect(result.faxFields.length).toBe(2);
    });

    it('should handle FaxSendTo_ with SourceData', () => {
      createComponent(baseData());
      const items = [
        makeReportItem({
          DisplayName: 'FaxSendTo_Person',
          Type: 0,
          SourceData: ['CSQL.T.F'],
        }),
      ];
      const result = component.processReportSections(items);
      expect(result.faxFields.length).toBe(2);
    });

    it('should ignore SendFormatEMail_ and SendFormatFax_ prefixes', () => {
      createComponent(baseData());
      const items = [
        makeReportItem({ DisplayName: 'SendFormatEMail_X', Type: 0 }),
        makeReportItem({ DisplayName: 'SendFormatFax_Y', Type: 0 }),
        makeReportItem({ DisplayName: 'SendFormatFaxTo_Z', Type: 0 }),
      ];
      const result = component.processReportSections(items);
      expect(result.documentFields.length).toBe(0);
      expect(result.sendFormatFields.length).toBe(0);
    });
  });

  describe('onDocument', () => {
    it('should open window when path is truthy', () => {
      createComponent(baseData());
      const spyOpen = spyOn(window, 'open');
      spyOn<any>(component, 'generateRDEURL').and.returnValue('http://fake-url');
      coreService.getSiteParameter.and.returnValue(of('/temp/path' as any));

      component.onDocument('MyDoc');

      expect(spyOpen).toHaveBeenCalledWith('http://fake-url', '_blank');
    });

    it('should show error toast when path is falsy', () => {
      createComponent(baseData());
      coreService.getSiteParameter.and.returnValue(of('' as any));

      component.onDocument('MyDoc');

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });
  });

  describe('generateRDEURL (private, tested via onDocument)', () => {
    it('should include episodeOID when set', () => {
      createComponent(baseData());
      component.episodeOID = '789';
      const spyOpen = spyOn(window, 'open');
      coreService.getSiteParameter.and.returnValue(of('/temp' as any));

      component.onDocument('DocName');

      const url = spyOpen.calls.mostRecent()?.args[0] as string;
      expect(url).toContain('episodeOID=789');
    });

    it('should not include episodeOID when not set', () => {
      createComponent(baseData());
      component.episodeOID = undefined;
      const spyOpen = spyOn(window, 'open');
      coreService.getSiteParameter.and.returnValue(of('/temp' as any));

      component.onDocument('DocName');

      const url = spyOpen.calls.mostRecent()?.args[0] as string;
      expect(url).not.toContain('episodeOID');
    });
  });

  describe('ngOnInit filters empty fields', () => {
    it('should filter out empty and whitespace-only fields', () => {
      const data = baseData();
      data.Report.ReportItems = [
        makeReportItem({ DisplayName: 'ValidField', Type: 0 }),
        makeReportItem({ DisplayName: '   ', Type: 0 }),
      ];
      createComponent(data);
      // Only the valid field should remain
      expect(component.documentFields.length).toBe(1);
    });

    it('should filter out empty sendFormatFields', () => {
      const data = baseData();
      data.Report.ReportItems = [
        makeReportItem({ DisplayName: 'SendFormat_Valid', Type: 0 }),
      ];
      createComponent(data);
      expect(component.sendFormatFields.length).toBeGreaterThan(0);
      component.sendFormatFields.forEach((f) => {
        expect(f.field.trim()).not.toBe('');
      });
    });

    it('should filter out empty emailFields', () => {
      const data = baseData();
      data.Report.ReportItems = [
        makeReportItem({ DisplayName: 'EMailSend_Addr', Type: 0 }),
      ];
      createComponent(data);
      expect(component.emailFields.length).toBeGreaterThan(0);
      component.emailFields.forEach((f) => {
        expect(f.field.trim()).not.toBe('');
      });
    });

    it('should filter out empty faxFields', () => {
      const data = baseData();
      data.Report.ReportItems = [
        makeReportItem({ DisplayName: 'FaxSend_123', Type: 0 }),
      ];
      createComponent(data);
      expect(component.faxFields.length).toBeGreaterThan(0);
      component.faxFields.forEach((f) => {
        expect(f.field.trim()).not.toBe('');
      });
    });
  });

  describe('loadParameters - LogicalJoin null coalescing fallbacks', () => {
    it('should use empty string when parentParam.LogicalJoin is undefined on group exit (line 170)', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 100,
          DisplayName: 'Group1',
          ParameterType: 'ParameterGroup',
          // LogicalJoin is intentionally undefined
        },
        {
          OID: 2,
          DisplayName: 'InGroupField',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          ContainerParameterOID: 100,
          PredicateValues: [{ Name: 'V1', OID: 1 }],
          PromptForValues: false,
          LogicalJoin: 'AND',
        },
        {
          OID: 3,
          DisplayName: 'OutField',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          ContainerParameterOID: 999,
          PredicateValues: [{ Name: 'V2', OID: 2 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      const allText = component.formattedParameters.map((p) => p.text).join(' ');
      expect(allText).toContain('OutField');
    });

    it('should use empty string when parentParam.LogicalJoin is undefined for second ParameterGroup (line 222)', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 100,
          DisplayName: 'Group1',
          ParameterType: 'ParameterGroup',
          // LogicalJoin is intentionally undefined
        },
        {
          OID: 2,
          DisplayName: 'Field1',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          ContainerParameterOID: 100,
          PredicateValues: [{ Name: 'V1', OID: 1 }],
          PromptForValues: false,
        },
        {
          OID: 200,
          DisplayName: 'Group2',
          ParameterType: 'ParameterGroup',
          // LogicalJoin is intentionally undefined
        },
        {
          OID: 3,
          DisplayName: 'Field2',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          ContainerParameterOID: 200,
          PredicateValues: [{ Name: 'V2', OID: 2 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      const allText = component.formattedParameters.map((p) => p.text).join(' ');
      expect(allText).toContain('Field1');
      expect(allText).toContain('Field2');
    });

    it('should use empty string when rp.LogicalJoin is undefined for non-grouped parameter (line 238)', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'Field1',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          PredicateValues: [{ Name: 'Val1', OID: 1 }],
          PromptForValues: false,
          // LogicalJoin intentionally undefined
        },
        {
          OID: 2,
          DisplayName: 'Field2',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          PredicateValues: [{ Name: 'Val2', OID: 2 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      const allText = component.formattedParameters.map((p) => p.text).join(' ');
      expect(allText).toContain('Field1');
      expect(allText).toContain('Field2');
    });

    it('should use empty string when rp.LogicalJoin is undefined in grouped parameter join (line 244)', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 100,
          DisplayName: 'Group1',
          ParameterType: 'ParameterGroup',
          LogicalJoin: 'AND',
        },
        {
          OID: 2,
          DisplayName: 'Field1',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          ContainerParameterOID: 100,
          PredicateValues: [{ Name: 'V1', OID: 1 }],
          PromptForValues: false,
          // LogicalJoin intentionally undefined
        },
        {
          OID: 3,
          DisplayName: 'Field2',
          ParameterType: 'Field',
          Operator: 'EqualTo',
          ContainerParameterOID: 100,
          PredicateValues: [{ Name: 'V2', OID: 2 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      const allText = component.formattedParameters.map((p) => p.text).join(' ');
      expect(allText).toContain('Field1');
      expect(allText).toContain('Field2');
    });
  });

  describe('loadParameters - PredicateValue null coalescing fallbacks', () => {
    it('should use OID.toString() when Name is missing in InList values (line 190-191)', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'ListField',
          ParameterType: 'Field',
          Operator: 'InList',
          PredicateValues: [
            { OID: 42 },
            { Name: null, OID: 55 },
          ],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      const allText = component.formattedParameters.map((p) => p.text).join(' ');
      expect(allText).toContain('42');
      expect(allText).toContain('55');
    });

    it('should use empty string when both Name and OID are missing in InList values', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'ListField',
          ParameterType: 'Field',
          Operator: 'InList',
          PredicateValues: [
            { Name: null, OID: null },
            {},
          ],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      // Should not throw, entries are created with empty/fallback text
      expect(component.formattedParameters.length).toBeGreaterThan(0);
    });

    it('should use OID.toString() when Name is missing in Between values (line 200-201)', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'BetweenField',
          ParameterType: 'Field',
          Operator: 'Between',
          PredicateValues: [
            { OID: 10 },
            { OID: 20 },
          ],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      expect(component.formattedParameters[0].text).toContain('10 and 20');
    });

    it('should use empty string when both Name and OID are missing in Between values', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'BetweenField',
          ParameterType: 'Field',
          Operator: 'Between',
          PredicateValues: [
            { Name: null, OID: null },
            { Name: null, OID: null },
          ],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      expect(component.formattedParameters[0].text).toContain(' and ');
    });

    it('should use OID.toString() when Name is missing in default operator value (line 208-210)', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'TestField',
          ParameterType: 'Field',
          Operator: 'GreaterThan',
          PredicateValues: [{ OID: 77 }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      expect(component.formattedParameters[0].text).toContain('77');
    });

    it('should use empty string when both Name and OID are missing in default operator value', () => {
      const data = baseData();
      data.Report.Parameters = [
        {
          OID: 1,
          DisplayName: 'TestField',
          ParameterType: 'Field',
          Operator: 'LessThan',
          PredicateValues: [{ Name: null, OID: null }],
          PromptForValues: false,
        },
      ];
      createComponent(data);
      expect(component.formattedParameters[0].text).toContain('Is Less Than');
    });
  });

  describe('processReportSections - SendFormat FormulaField', () => {
    it('should add (Formula Field) suffix for SendFormat_ with FormulaField type (line 356)', () => {
      createComponent(baseData());
      const items = [makeReportItem({ DisplayName: 'SendFormat_PDF', Type: 1 })];
      const result = component.processReportSections(items);
      expect(result.sendFormatFields[0].field).toContain('(Formula Field)');
    });
  });
});
