import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';

import { NewbornGridComponent } from './newborn-grid.component';

describe('NewbornGridComponent', () => {
  let component: NewbornGridComponent;
  let fixture: ComponentFixture<NewbornGridComponent>;
  let fb: UntypedFormBuilder;
  let mockModalService: jasmine.SpyObj<BsModalService>;

  function childGroup(overrides: any = {}): UntypedFormGroup {
    return fb.group({
      OID: [overrides.OID ?? 0],
      Name: [overrides.Name ?? ''],
      Pediatrician: [overrides.Pediatrician ?? { OID: 0, Code: '', Name: '' }],
    });
  }

  function buildForm(children: UntypedFormGroup[] = []): UntypedFormGroup {
    return fb.group({
      Children: fb.array(children),
    });
  }

  beforeEach(async () => {
    fb = new UntypedFormBuilder();

    mockModalService = jasmine.createSpyObj('BsModalService', ['show'], {
      onHidden: new Subject<void>(),
      onHide: new Subject<void>(),
    });

    await TestBed.configureTestingModule({
      declarations: [NewbornGridComponent],
      imports: [FormsModule, ReactiveFormsModule],
      providers: [{ provide: BsModalService, useValue: mockModalService }],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideTemplate(NewbornGridComponent, '<div></div>')
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(NewbornGridComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ======== rows getter ========
  describe('rows getter', () => {
    it('should return [] when theForm is undefined', () => {
      component.theForm = undefined as any;
      expect(component.rows).toEqual([]);
    });

    it('should return [] when Children control is absent', () => {
      component.theForm = fb.group({});
      expect(component.rows).toEqual([]);
    });

    it('should return [] when Children array is empty', () => {
      component.theForm = buildForm([]);
      expect(component.rows).toEqual([]);
    });

    it('should map each Children control to its raw value', () => {
      component.theForm = buildForm([
        childGroup({ OID: 1, Name: 'Baby A' }),
        childGroup({ OID: 2, Name: 'Baby B' }),
      ]);
      const rows = component.rows;
      expect(rows.length).toBe(2);
      expect(rows[0].OID).toBe(1);
      expect(rows[0].Name).toBe('Baby A');
      expect(rows[1].OID).toBe(2);
    });

    it('should include disabled control values via getRawValue', () => {
      const grp = childGroup({ OID: 3, Name: 'Baby C' });
      grp.disable();
      component.theForm = buildForm([grp]);
      const rows = component.rows;
      expect(rows.length).toBe(1);
      expect(rows[0].OID).toBe(3);
    });
  });

  // ======== Outputs ========
  describe('onAddNewborn', () => {
    it('should emit addNewborn', () => {
      const spy = spyOn(component.addNewborn, 'emit');
      component.onAddNewborn();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('onViewBaby', () => {
    it('should emit babySelected with the row', () => {
      const spy = spyOn(component.babySelected, 'emit');
      const row = { OID: 9, Name: 'Baby Z' } as any;
      component.onViewBaby(row);
      expect(spy).toHaveBeenCalledWith(row);
    });
  });
});
