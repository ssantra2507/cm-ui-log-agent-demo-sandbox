import { TestBed } from '@angular/core/testing';
import { CommentTemplateOptions } from 'src/cm-core/classes/constant';
import { UIControlComponentService } from './UIControlComponent.service';

describe('UIControlComponentService', () => {
  let service: UIControlComponentService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(UIControlComponentService);
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should initialise UIControlList as an empty Set', () => {
      expect(service.UIControlList.size).toBe(0);
    });

    it('should initialise saveOrTabDeferGeneric with null', () => {
      expect(service.saveOrTabDeferGeneric.getValue()).toBeNull();
    });

    it('should initialise GenericUF with null', () => {
      expect(service.GenericUF.getValue()).toBeNull();
    });

    it('should initialise formPatchCompleted signal as false', () => {
      expect(service.formPatchCompleted()).toBeFalse();
    });

    it('should expose UIControlValueChanges as an Observable', () => {
      expect(typeof service.UIControlValueChanges.subscribe).toBe('function');
    });
  });

  // ─── UIControlList getter ─────────────────────────────────────────────────

  describe('UIControlList getter', () => {
    it('should return the internal Set instance', () => {
      expect(service.UIControlList).toBeInstanceOf(Set);
    });

    it('should reflect items added via addUIControlNameToList', () => {
      service.addUIControlNameToList('control-A');
      expect(service.UIControlList.has('control-A')).toBeTrue();
    });
  });

  // ─── addUIControlNameToList ───────────────────────────────────────────────

  describe('addUIControlNameToList', () => {
    it('should add a new control name to the list', () => {
      service.addUIControlNameToList('myControl');
      expect(service.UIControlList.size).toBe(1);
      expect(service.UIControlList.has('myControl')).toBeTrue();
    });

    it('should not create duplicates when the same name is added twice', () => {
      service.addUIControlNameToList('dupControl');
      service.addUIControlNameToList('dupControl');
      expect(service.UIControlList.size).toBe(1);
    });

    it('should accumulate multiple distinct control names', () => {
      service.addUIControlNameToList('ctrl1');
      service.addUIControlNameToList('ctrl2');
      service.addUIControlNameToList('ctrl3');
      expect(service.UIControlList.size).toBe(3);
    });
  });

  // ─── clearUIControlList ───────────────────────────────────────────────────

  describe('clearUIControlList', () => {
    it('should empty the list after items have been added', () => {
      service.addUIControlNameToList('ctrl1');
      service.addUIControlNameToList('ctrl2');
      service.clearUIControlList();
      expect(service.UIControlList.size).toBe(0);
    });

    it('should be safe to call on an already-empty list', () => {
      service.clearUIControlList();
      expect(service.UIControlList.size).toBe(0);
    });
  });

  // ─── saveOrTabDeferGeneric ────────────────────────────────────────────────

  describe('saveOrTabDeferGeneric', () => {
    it('should emit true when next(true) is called', () => {
      let emitted: boolean;
      service.saveOrTabDeferGeneric.subscribe(v => (emitted = v));
      service.saveOrTabDeferGeneric.next(true);
      expect(emitted).toBeTrue();
    });

    it('should emit false when next(false) is called', () => {
      let emitted: boolean;
      service.saveOrTabDeferGeneric.subscribe(v => (emitted = v));
      service.saveOrTabDeferGeneric.next(false);
      expect(emitted).toBeFalse();
    });

    it('should retain the latest value (BehaviorSubject)', () => {
      service.saveOrTabDeferGeneric.next(true);
      expect(service.saveOrTabDeferGeneric.getValue()).toBeTrue();
    });
  });

  // ─── GenericUF ────────────────────────────────────────────────────────────

  describe('GenericUF', () => {
    it('should emit true when next(true) is called', () => {
      let emitted: boolean;
      service.GenericUF.subscribe(v => (emitted = v));
      service.GenericUF.next(true);
      expect(emitted).toBeTrue();
    });

    it('should emit false when next(false) is called', () => {
      let emitted: boolean;
      service.GenericUF.subscribe(v => (emitted = v));
      service.GenericUF.next(false);
      expect(emitted).toBeFalse();
    });

    it('should retain the latest value (BehaviorSubject)', () => {
      service.GenericUF.next(true);
      expect(service.GenericUF.getValue()).toBeTrue();
    });
  });

  // ─── formPatchCompleted signal ────────────────────────────────────────────

  describe('formPatchCompleted', () => {
    it('should update to true when set', () => {
      service.formPatchCompleted.set(true);
      expect(service.formPatchCompleted()).toBeTrue();
    });

    it('should update back to false when set', () => {
      service.formPatchCompleted.set(true);
      service.formPatchCompleted.set(false);
      expect(service.formPatchCompleted()).toBeFalse();
    });
  });

  // ─── onUIControlValueChange / UIControlValueChanges ──────────────────────

  describe('onUIControlValueChange / UIControlValueChanges', () => {
    it('should emit a [name, value] tuple to UIControlValueChanges', () => {
      let received: [string, unknown];
      service.UIControlValueChanges.subscribe(v => (received = v));

      service.onUIControlValueChange('fieldA', 'someValue');

      expect(received).toEqual(['fieldA', 'someValue']);
    });

    it('should emit unknown value types (number, object)', () => {
      let received: [string, unknown];
      service.UIControlValueChanges.subscribe(v => (received = v));

      service.onUIControlValueChange('fieldB', { nested: 42 });

      expect(received).toEqual(['fieldB', { nested: 42 }]);
    });

    it('should emit each successive change independently', () => {
      const emissions: [string, unknown][] = [];
      service.UIControlValueChanges.subscribe(v => emissions.push(v));

      service.onUIControlValueChange('f1', 1);
      service.onUIControlValueChange('f2', 2);

      expect(emissions.length).toBe(2);
      expect(emissions[0]).toEqual(['f1', 1]);
      expect(emissions[1]).toEqual(['f2', 2]);
    });
  });

  // ─── getTemplateParams / setTemplateParams ────────────────────────────────

  describe('getTemplateParams / setTemplateParams', () => {
    it('should return an Observable from getTemplateParams', () => {
      const obs = service.getTemplateParams();
      expect(typeof obs.subscribe).toBe('function');
    });

    it('should emit null initially', () => {
      let received: CommentTemplateOptions;
      service.getTemplateParams().subscribe(v => (received = v));
      expect(received).toBeNull();
    });

    it('should emit the params object after setTemplateParams is called', () => {
      const params: CommentTemplateOptions = {
        showTemplateSelection: true,
        templateOrigin: null,
        templateFunction: null,
        filterTemplates: null,
      };
      let received: CommentTemplateOptions;
      service.getTemplateParams().subscribe(v => (received = v));

      service.setTemplateParams(params);

      expect(received).toEqual(params);
    });

    it('should emit null when setTemplateParams is called with null', () => {
      service.setTemplateParams({ showTemplateSelection: true } as any);
      let received: CommentTemplateOptions;
      service.getTemplateParams().subscribe(v => (received = v));

      service.setTemplateParams(null);

      expect(received).toBeNull();
    });
  });

  // ─── getRetrigger / setRetrigger ──────────────────────────────────────────

  describe('getRetrigger / setRetrigger', () => {
    it('should return an Observable from getRetrigger', () => {
      const obs = service.getRetrigger();
      expect(typeof obs.subscribe).toBe('function');
    });

    it('should emit the fieldId passed to setRetrigger', () => {
      let received: string;
      service.getRetrigger().subscribe(v => (received = v));

      service.setRetrigger('field-123');

      expect(received).toBe('field-123');
    });

    it('should emit each successive fieldId independently', () => {
      const emissions: string[] = [];
      service.getRetrigger().subscribe(v => emissions.push(v));

      service.setRetrigger('field-A');
      service.setRetrigger('field-B');

      expect(emissions).toEqual(['field-A', 'field-B']);
    });
  });
});
