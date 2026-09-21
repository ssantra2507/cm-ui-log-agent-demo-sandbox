import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { MicrobiologyResults } from 'projects/cm-midas-api';
import { ResponsesTabComponent } from './responses-tab.component';

describe('ResponsesTabComponent', () => {
  let component: ResponsesTabComponent;
  let fixture: ComponentFixture<ResponsesTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResponsesTabComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ResponsesTabComponent);
    component = fixture.componentInstance;
  });

  // INITIAL STATE
  describe('INITIAL STATE', () => {
    // Verifies the component instantiates without a model bound
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // Verifies the optional theModel input defaults to undefined
    it('should default theModel to undefined', () => {
      expect(component.theModel()).toBeUndefined();
    });
  });

  // COMPUTED SIGNALS
  describe('COMPUTED SIGNALS — responses()', () => {
    // Verifies the ?. nullish guard: no model bound -> empty array, never throws
    it('should return an empty array when theModel is undefined', () => {
      expect(component.responses()).toEqual([]);
    });

    // Verifies the `|| []` fallback when the model exists but Response is undefined
    it('should return an empty array when Response is undefined on the model', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
      } as MicrobiologyResults);
      expect(component.responses()).toEqual([]);
    });

    // Verifies the `|| []` fallback when Response is explicitly null
    it('should return an empty array when Response is null', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        Response: null,
      } as unknown as MicrobiologyResults);
      expect(component.responses()).toEqual([]);
    });

    // Verifies the empty-collection path: an empty Response array passes through as-is
    it('should return an empty array when Response is an empty array', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        Response: [],
      } as unknown as MicrobiologyResults);
      expect(component.responses()).toEqual([]);
    });

    // Verifies the truthy path: a populated Response array is returned unchanged
    it('should return the Response array when populated', () => {
      const responses = [
        { Prompt: 'Isolation required?', Response: 'Yes' },
        { Prompt: 'Notified?', Response: 'No' },
      ];
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        Response: responses,
      } as unknown as MicrobiologyResults);

      expect(component.responses().length).toBe(2);
      expect(component.responses()).toEqual(responses);
    });

    // Verifies the boundary case of a single response row
    it('should return a single-element array when one response exists', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        Response: [{ Prompt: 'Prompt A', Response: 'Value A' }],
      } as unknown as MicrobiologyResults);
      expect(component.responses().length).toBe(1);
    });

    // Verifies the computed recomputes when the source input signal changes
    it('should recompute when theModel input changes', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        Response: [{ Prompt: 'First', Response: '1' }],
      } as unknown as MicrobiologyResults);
      expect(component.responses().length).toBe(1);

      fixture.componentRef.setInput('theModel', {
        OID: 2,
        Response: [
          { Prompt: 'Second', Response: '2' },
          { Prompt: 'Third', Response: '3' },
        ],
      } as unknown as MicrobiologyResults);
      expect(component.responses().length).toBe(2);
      expect(component.responses()[0].Prompt).toBe('Second');
    });

    // Verifies falling back to empty when the model is cleared after being set
    it('should fall back to an empty array when theModel is reset to undefined', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        Response: [{ Prompt: 'Prompt A', Response: 'Value A' }],
      } as unknown as MicrobiologyResults);
      expect(component.responses().length).toBe(1);

      fixture.componentRef.setInput('theModel', undefined);
      expect(component.responses()).toEqual([]);
    });
  });

  // TEMPLATE INTERACTIONS
  describe('TEMPLATE INTERACTIONS', () => {
    // Verifies the read-only template renders without error for the populated case
    it('should render without error when responses are present', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        Response: [{ Prompt: 'Prompt A', Response: 'Value A' }],
      } as unknown as MicrobiologyResults);
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the template renders without error for the empty case
    it('should render without error when there are no responses', () => {
      expect(() => fixture.detectChanges()).not.toThrow();
    });
  });
});
