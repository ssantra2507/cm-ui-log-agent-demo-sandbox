import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { DOCUMENT } from '@angular/common';
import { Subject } from 'rxjs';
import { MCGHandleExitComponent } from './handle-exit.component';

describe('MCGHandleExitComponent', () => {
  let component: MCGHandleExitComponent;
  let fixture: ComponentFixture<MCGHandleExitComponent>;
  let queryParamsSubject: Subject<any>;
  let mockParent: { postMessage: jasmine.Spy };
  let mockDocument: Partial<Document>;

  beforeEach(async () => {
    queryParamsSubject = new Subject<any>();
    mockParent = { postMessage: jasmine.createSpy('postMessage') };
    mockDocument = {
      defaultView: {
        parent: mockParent,
      } as any,
      querySelectorAll: (selector: string) => document.querySelectorAll(selector),
    };

    await TestBed.configureTestingModule({
      imports: [MCGHandleExitComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { queryParams: queryParamsSubject.asObservable() },
        },
        { provide: DOCUMENT, useValue: mockDocument },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MCGHandleExitComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have querySub undefined before ngOnInit', () => {
      expect(component.querySub).toBeUndefined();
    });
  });

  describe('ngOnInit', () => {
    it('should subscribe to queryParams and call postMessage when params are truthy', () => {
      fixture.detectChanges(); // triggers ngOnInit
      queryParamsSubject.next({ someParam: 'value' });
      expect(mockParent.postMessage).toHaveBeenCalledWith('MCG workflow complete');
    });

    it('should NOT call postMessage when params are falsy (null)', () => {
      fixture.detectChanges();
      queryParamsSubject.next(null);
      expect(mockParent.postMessage).not.toHaveBeenCalled();
    });

    it('should set querySub after ngOnInit', () => {
      fixture.detectChanges();
      expect(component.querySub).toBeDefined();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe querySub when it exists', () => {
      fixture.detectChanges();
      const spy = spyOn(component.querySub, 'unsubscribe');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });

    it('should not throw when querySub is undefined', () => {
      component.querySub = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });
});
