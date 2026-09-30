import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { MessageQueueError } from 'projects/cm-midas-api';
import { MessageQueueDetailModalComponent } from './message-queue-detail-modal.component';

describe('MessageQueueDetailModalComponent', () => {
  let component: MessageQueueDetailModalComponent;
  let fixture: ComponentFixture<MessageQueueDetailModalComponent>;
  let bsModalRefMock: jasmine.SpyObj<BsModalRef>;

  const variables = [
    { Variable: 'Alpha', Value: 'one' },
    { Variable: 'Beta', Value: 'two, "quoted"' },
    { Variable: 'Gamma', Value: 'three' },
  ];

  const init = (detail: Partial<MessageQueueError> | undefined): void => {
    component.messageDetail = detail as MessageQueueError;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    bsModalRefMock = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [MessageQueueDetailModalComponent],
      providers: [{ provide: BsModalRef, useValue: bsModalRefMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(MessageQueueDetailModalComponent);
    component = fixture.componentInstance;
  });

  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should load the variables from the message detail', () => {
      init({ Code: '1', Variables: variables });
      expect(component.allVariables().length).toBe(3);
      expect(component.variableCount()).toBe(3);
    });

    it('should leave the variables empty when the detail has none', () => {
      init({ Code: '1' });
      expect(component.allVariables()).toEqual([]);
    });

    it('should tolerate a missing message detail', () => {
      init(undefined);
      expect(component.allVariables()).toEqual([]);
    });

    it('should mirror the search control into searchTerm', () => {
      init({ Code: '1', Variables: variables });
      component.searchControl.setValue('alp');
      expect(component.searchTerm()).toBe('alp');
    });

    it('should reset searchTerm when the control value is null', () => {
      init({ Code: '1', Variables: variables });
      component.searchControl.setValue('alp');
      component.searchControl.setValue(null);
      expect(component.searchTerm()).toBe('');
    });
  });

  describe('errorMessage', () => {
    it('should report no message when there is no detail', () => {
      init(undefined);
      expect(component.errorMessage()).toBe('No error message available');
    });

    it('should describe a .NET error code', () => {
      init({ Code: '.NET123', Error: 'ignored' });
      expect(component.errorMessage()).toBe('.NET Application Error');
    });

    it('should describe an ANGULAR error code', () => {
      init({ Code: 'ANGULAR1', Error: 'ignored' });
      expect(component.errorMessage()).toBe('Angular Application Error');
    });

    it('should join the error text and source code when line and routine are empty', () => {
      init({ Code: '1', Error: 'Boom', SourceCode: 'do x' });
      expect(component.errorMessage()).toBe('Boom\ndo x');
    });

    it('should show only the error text when there is no source code', () => {
      init({ Code: '1', Error: 'Boom' });
      expect(component.errorMessage()).toBe('Boom');
    });

    it('should show only the source code when there is no error text', () => {
      init({ Code: '1', SourceCode: 'do x' });
      expect(component.errorMessage()).toBe('do x');
    });

    it('should report no message when everything is empty', () => {
      init({ Code: '1' });
      expect(component.errorMessage()).toBe('No error message available');
    });

    it('should format Line^Routine when either is present', () => {
      init({ Code: '1', Error: 'Boom', Line: '5', Routine: 'Foo', SourceCode: 'do x' });
      expect(component.errorMessage()).toBe('Boom  5^Foo:\ndo x');
    });

    it('should show the source code alone when line/routine exist but the error text is empty', () => {
      init({ Code: '1', Line: '5', SourceCode: 'do x' });
      expect(component.errorMessage()).toBe('do x');
    });

    it('should report no message when line/routine exist but error text and source are empty', () => {
      init({ Code: '1', Routine: 'Foo' });
      expect(component.errorMessage()).toBe('No error message available');
    });

    it('should omit the source code when line/routine exist and there is none', () => {
      init({ Code: '1', Error: 'Boom', Line: '5' });
      expect(component.errorMessage()).toBe('Boom  5^:');
    });
  });

  describe('filteredVariables', () => {
    beforeEach(() => init({ Code: '1', Variables: [...variables, { Variable: undefined, Value: undefined }] }));

    it('should return every variable when the search term is blank', () => {
      component.searchTerm.set('   ');
      expect(component.filteredVariables().length).toBe(4);
    });

    it('should match on variable name by default', () => {
      component.searchTerm.set('ALP');
      expect(component.filteredVariables().map((v) => v.Variable)).toEqual(['Alpha']);
    });

    it('should match on variable data when the data tab is active', () => {
      component.setActiveTab('data');
      component.searchTerm.set('three');
      expect(component.activeTab()).toBe('data');
      expect(component.filteredVariables().map((v) => v.Variable)).toEqual(['Gamma']);
    });

    it('should invert the match in does-not-contain mode', () => {
      component.setMatchMode('does-not-contain');
      component.searchTerm.set('alpha');
      expect(component.matchMode()).toBe('does-not-contain');
      expect(component.filteredVariables().map((v) => v.Variable)).toEqual(['Beta', 'Gamma', undefined]);
      expect(component.variableCount()).toBe(3);
    });
  });

  describe('close', () => {
    it('should hide the modal', () => {
      init({ Code: '1' });
      component.close();
      expect(bsModalRefMock.hide).toHaveBeenCalled();
    });
  });

  describe('downloadVariables', () => {
    let link: { href?: string; download?: string; click: jasmine.Spy };
    let createObjectURLSpy: jasmine.Spy;
    let revokeObjectURLSpy: jasmine.Spy;

    // Spies go on after the first detectChanges: Angular itself renders through document.createElement.
    const initAndSpy = (detail: Partial<MessageQueueError>): void => {
      init(detail);
      link = { click: jasmine.createSpy('click') };
      spyOn(document, 'createElement').and.returnValue(link as unknown as HTMLAnchorElement);
      createObjectURLSpy = spyOn(URL, 'createObjectURL').and.returnValue('blob:mock');
      revokeObjectURLSpy = spyOn(URL, 'revokeObjectURL');
    };

    it('should do nothing when there are no variables', () => {
      initAndSpy({ Code: '1' });
      component.downloadVariables();
      expect(createObjectURLSpy).not.toHaveBeenCalled();
    });

    it('should download a CSV named after the message code', () => {
      initAndSpy({ Code: '42', Variables: variables });
      component.downloadVariables();
      expect(link.download).toBe('message-variables-42.csv');
      expect(link.href).toBe('blob:mock');
      expect(link.click).toHaveBeenCalled();
      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock');
    });

    it('should escape commas and quotes in the CSV body', async () => {
      initAndSpy({ Code: '42', Variables: variables });
      component.downloadVariables();
      const blob = createObjectURLSpy.calls.mostRecent().args[0] as Blob;
      const text = await blob.text();
      expect(text).toBe('Variable,Value\r\nAlpha,one\r\nBeta,"two, ""quoted"""\r\nGamma,three');
    });

    it('should write empty cells for null values', async () => {
      initAndSpy({ Code: '42', Variables: [{ Variable: 'A', Value: null }] });
      component.downloadVariables();
      const text = await (createObjectURLSpy.calls.mostRecent().args[0] as Blob).text();
      expect(text).toBe('Variable,Value\r\nA,');
    });

    it('should fall back to an "export" file name when the detail has no code', () => {
      initAndSpy({ Variables: variables });
      component.downloadVariables();
      expect(link.download).toBe('message-variables-export.csv');
    });

    it('should fall back to an "export" file name when the detail is cleared after init', () => {
      initAndSpy({ Code: '1', Variables: variables });
      component.messageDetail = undefined;
      component.downloadVariables();
      expect(link.download).toBe('message-variables-export.csv');
    });
  });
});
