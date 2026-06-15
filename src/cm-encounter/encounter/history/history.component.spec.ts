import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HistoryComponent } from './history.component';
import { EncounterModel } from '../../classes/encounter-model';

describe('HistoryComponent', () => {
  let component: HistoryComponent;
  let fixture: ComponentFixture<HistoryComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [HistoryComponent],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(HistoryComponent, {
        set: { template: '<div></div>' },
      })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(HistoryComponent);
    component = fixture.componentInstance;
    component.theData = new EncounterModel();
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have theData input set and accept new values', () => {
      expect(component.theData).toBeDefined();
      expect(component.theData instanceof EncounterModel).toBeTrue();

      const newData = new EncounterModel();
      component.theData = newData;
      expect(component.theData).toBe(newData);
    });

    it('should have trackByFn defined and return the index', () => {
      expect(component.trackByFn).toBeDefined();
      expect(typeof component.trackByFn).toBe('function');
      expect(component.trackByFn(0)).toBe(0);
      expect(component.trackByFn(5)).toBe(5);
    });
  });

  describe('get', () => {
    it('should return the field value when theData has a truthy field', () => {
      component.theData.Complaints = [{ Complaint: 'test' }] as any;
      expect(component.get('Complaints')).toEqual([{ Complaint: 'test' }]);

      (component.theData as any).SomeField = 'hello';
      expect(component.get('SomeField')).toBe('hello');

      (component.theData as any).SomeNumber = 42;
      expect(component.get('SomeNumber')).toBe(42);
    });

    it('should return null when theData is null or undefined', () => {
      component.theData = null;
      expect(component.get('Complaints')).toBeNull();

      component.theData = undefined;
      expect(component.get('Complaints')).toBeNull();
    });

    it('should return null when the field does not exist or is falsy', () => {
      expect(component.get('NonExistentField')).toBeNull();

      (component.theData as any).EmptyStr = '';
      expect(component.get('EmptyStr')).toBeNull();

      (component.theData as any).Zero = 0;
      expect(component.get('Zero')).toBeNull();
    });
  });
});
