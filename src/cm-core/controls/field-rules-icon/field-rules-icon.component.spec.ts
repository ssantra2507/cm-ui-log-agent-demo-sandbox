import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FieldRulesIconComponent } from './field-rules-icon.component';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('FieldRulesIconComponent', () => {
  let component: FieldRulesIconComponent;
  let fixture: ComponentFixture<FieldRulesIconComponent>;
  let service: FieldRulesService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FieldRulesIconComponent],
      imports: [ModalModule.forRoot()],
      providers: [BsModalService],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FieldRulesIconComponent);
    component = fixture.componentInstance;
    service = TestBed.inject(FieldRulesService);
    fixture.detectChanges();
  });

  afterEach(() => {
    component = null;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('cmClass / cmclass', () => {
    it('should have default cmClass of m-1', () => {
      expect(component.cmClass).toEqual('m-1');
    });

    it('should set cmClass directly', () => {
      component.cmClass = 'abc';
      expect(component.cmClass).toEqual('abc');
    });

    it('should get default cmclass', () => {
      expect(component.cmclass).toEqual('m-1');
    });

    it('should set cmclass via setter', () => {
      component.cmclass = 'custom-class';
      expect(component.cmclass).toEqual('custom-class');
      expect(component.cmClass).toEqual('custom-class');
    });
  });

  describe('toggleRulesDisplay', () => {
    it('should call setShowRules with true', () => {
      const spy = spyOn(service, 'setShowRules');
      component.toggleRulesDisplay(true);
      expect(spy).toHaveBeenCalledWith(true);
    });

    it('should call setShowRules with false', () => {
      const spy = spyOn(service, 'setShowRules');
      component.toggleRulesDisplay(false);
      expect(spy).toHaveBeenCalledWith(false);
    });
  });

  describe('fieldRulesService', () => {
    it('should be injected', () => {
      expect(component.fieldRulesService).toBeDefined();
    });
  });
});
