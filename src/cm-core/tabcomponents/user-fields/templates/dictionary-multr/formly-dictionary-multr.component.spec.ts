import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormlyDictionaryMultrComponent } from './formly-dictionary-multr.component';
import { NO_ERRORS_SCHEMA, ApplicationRef } from '@angular/core';
import { FormControl, FormGroup, FormGroupDirective, UntypedFormArray, UntypedFormBuilder } from '@angular/forms';
import { FormlyModule } from '@ngx-formly/core';
import { Subject } from 'rxjs';

// ─── helpers ─────────────────────────────────────────────────────────────────

function buildField(propsOverrides: Record<string, unknown> = {}): any {
  const formControl = new FormControl(null);
  const form = new FormGroup({ testMultiDict: formControl });
  return {
    key: 'testMultiDict',
    type: 'cm-formly-dictionarymultr',
    props: {
      label: 'Multi Dictionary',
      required: false,
      dictionary: 'UserDefn',
      ...propsOverrides,
    },
    templateOptions: {
      label: 'Multi Dictionary',
      dictionary: 'UserDefn',
      ...propsOverrides,
    },
    form,
    formControl,
    model: {},
    data: {
      fieldID: 'testMultiDict',
      fieldType: 'SelectMultipleFromLookup',
      inGrid: false,
      fieldWidth: 'auto',
      field: null,
      model: null,
    },
  };
}

/** Build a fake DictionaryMultRComponent instance exposing `fa`. */
function buildFakeMultr(faOverride?: UntypedFormArray): any {
  const fa = faOverride ?? new UntypedFormBuilder().array([]);
  return { fa };
}

// ─── suite ───────────────────────────────────────────────────────────────────

describe('FormlyDictionaryMultrComponent', () => {
  let component: FormlyDictionaryMultrComponent;
  let fixture: ComponentFixture<FormlyDictionaryMultrComponent>;
  let appRefMock: jasmine.SpyObj<ApplicationRef>;

  beforeEach(async () => {
    appRefMock = jasmine.createSpyObj('ApplicationRef', ['tick']);

    await TestBed.configureTestingModule({
      declarations: [FormlyDictionaryMultrComponent],
      imports: [FormlyModule.forRoot()],
      providers: [
        { provide: ApplicationRef, useValue: appRefMock },
        FormGroupDirective,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FormlyDictionaryMultrComponent);
    component = fixture.componentInstance;
    component.field = buildField();
  });

  afterEach(() => {
    component.ngOnDestroy();
    fixture.destroy();
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('initial state', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should expose fieldID from base class', () => {
      expect(component.fieldID).toBe('testMultiDict');
    });

    it('should have the correct templateItem with Name and NameName keys', () => {
      expect(component.templateItem).toEqual({ Name: '', NameName: '' });
    });

    it('templateItem should have both keys required by cm-dictionarymultr', () => {
      expect(Object.keys(component.templateItem)).toContain('Name');
      expect(Object.keys(component.templateItem)).toContain('NameName');
    });
  });

  // ─── ngAfterViewInit — multr.fa present ──────────────────────────────────

  describe('ngAfterViewInit — with fa present', () => {
    it('should subscribe to fa.valueChanges and call appRef.tick() on emission', fakeAsync(() => {
      const fa = new UntypedFormBuilder().array([]);
      component.multr = buildFakeMultr(fa);

      component.ngAfterViewInit();

      fa.setValue([]);
      tick();

      expect(appRefMock.tick).toHaveBeenCalledTimes(1);
    }));

    it('should call appRef.tick() on each subsequent fa.valueChanges emission', fakeAsync(() => {
      const fa = new UntypedFormBuilder().array([]);
      component.multr = buildFakeMultr(fa);

      component.ngAfterViewInit();

      fa.setValue([]);
      tick();
      fa.setValue([]);
      tick();

      expect(appRefMock.tick).toHaveBeenCalledTimes(2);
    }));
  });

  // ─── ngAfterViewInit — multr.fa absent ───────────────────────────────────

  describe('ngAfterViewInit — with fa absent (null)', () => {
    it('should not throw when multr.fa is null', () => {
      component.multr = buildFakeMultr(null);
      expect(() => component.ngAfterViewInit()).not.toThrow();
    });

    it('should not call appRef.tick() when fa is null', fakeAsync(() => {
      component.multr = buildFakeMultr(null);
      component.ngAfterViewInit();
      tick();
      expect(appRefMock.tick).not.toHaveBeenCalled();
    }));
  });

  // ─── ngAfterViewInit — multr itself absent ────────────────────────────────

  describe('ngAfterViewInit — multr ViewChild not initialised', () => {
    it('should not throw when multr is undefined', () => {
      (component as any).multr = undefined;
      expect(() => component.ngAfterViewInit()).not.toThrow();
    });
  });

  // ─── subscription cleanup ─────────────────────────────────────────────────

  describe('ngOnDestroy', () => {
    it('should not throw on destroy', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should stop reacting to fa.valueChanges after destroy', fakeAsync(() => {
      const fa = new UntypedFormBuilder().array([]);
      component.multr = buildFakeMultr(fa);

      component.ngAfterViewInit();
      component.ngOnDestroy();

      fa.setValue([]);
      tick();

      expect(appRefMock.tick).not.toHaveBeenCalled();
    }));
  });

  // ─── fieldID getter ───────────────────────────────────────────────────────

  describe('fieldID getter', () => {
    it('should return the field key as a string', () => {
      component.field = buildField();
      component.field.key = 'myDictKey';
      expect(component.fieldID).toBe('myDictKey');
    });

    it('should return empty string when field key is not set', () => {
      component.field = buildField();
      component.field.key = undefined;
      expect(component.fieldID).toBe('');
    });
  });
});
