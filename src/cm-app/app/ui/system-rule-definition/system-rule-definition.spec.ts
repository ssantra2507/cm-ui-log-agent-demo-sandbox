import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BehaviorSubject, EMPTY } from 'rxjs';

import { SystemRuleDefinitionSideBarComponent } from './system-rule-definition';
import { AuthenticationService } from 'src/cm-services/public-api';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';

describe('SystemRuleDefinitionSideBarComponent', () => {
  let component: SystemRuleDefinitionSideBarComponent;
  let fixture: ComponentFixture<SystemRuleDefinitionSideBarComponent>;

  const authServiceMock = {
    getSessionId: jasmine.createSpy('getSessionId').and.returnValue(42),
  };

  const sysRuleFunctionsSidebarStatusSubject = new BehaviorSubject<boolean>(false);

  const sidebarCommentsServiceMock = {
    getSysRuleFunctionsSidebarStatus: jasmine.createSpy('getSysRuleFunctionsSidebarStatus').and.returnValue(sysRuleFunctionsSidebarStatusSubject.asObservable()),
    setSysRuleFunctionsSidebarStatus: jasmine.createSpy('setSysRuleFunctionsSidebarStatus'),
    getSysRuleFunctionsDetails: jasmine.createSpy('getSysRuleFunctionsDetails').and.returnValue(EMPTY),
    setSysRuleFunctionsDetails: jasmine.createSpy('setSysRuleFunctionsDetails'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SystemRuleDefinitionSideBarComponent],
      providers: [
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: SidebarCommentsService, useValue: sidebarCommentsServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SystemRuleDefinitionSideBarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set lookupID from authenticationService.getSessionId on init', () => {
    expect(component.lookupID).toBe(42);
  });

  describe('sysRuleFunctionsTotal', () => {
    it('should return 0 when sysRuleFunctionsDetails is undefined', () => {
      component.sysRuleFunctionsDetails = undefined;
      expect(component.sysRuleFunctionsTotal).toBe(0);
    });

    it('should return 0 when functions is missing', () => {
      component.sysRuleFunctionsDetails = {} as any;
      expect(component.sysRuleFunctionsTotal).toBe(0);
    });

    it('should return the functions length when present', () => {
      component.sysRuleFunctionsDetails = { functions: [{}, {}] } as any;
      expect(component.sysRuleFunctionsTotal).toBe(2);
    });
  });

  describe('sysRuleFunctionsPagedRows', () => {
    it('should return an empty array when functions is missing', () => {
      component.sysRuleFunctionsDetails = undefined;
      expect(component.sysRuleFunctionsPagedRows).toEqual([]);
    });

    it('should return the first page of rows', () => {
      const rows = Array.from({ length: 15 }, (_, i) => ({ Function: `F${i}` }));
      component.sysRuleFunctionsDetails = { functions: rows } as any;
      component.sysRuleFunctionsPage = 1;
      expect(component.sysRuleFunctionsPagedRows).toEqual(rows.slice(0, 10));
    });

    it('should return the second page of rows', () => {
      const rows = Array.from({ length: 15 }, (_, i) => ({ Function: `F${i}` }));
      component.sysRuleFunctionsDetails = { functions: rows } as any;
      component.sysRuleFunctionsPage = 2;
      expect(component.sysRuleFunctionsPagedRows).toEqual(rows.slice(10, 20));
    });
  });

  describe('onSysRuleFunctionsPageChange', () => {
    it('should use detail.page when present', () => {
      component.onSysRuleFunctionsPageChange({ detail: { page: 3 } } as unknown as CustomEvent);
      expect(component.sysRuleFunctionsPage).toBe(3);
    });

    it('should fall back to detail.current when page is absent', () => {
      component.onSysRuleFunctionsPageChange({ detail: { current: 4 } } as unknown as CustomEvent);
      expect(component.sysRuleFunctionsPage).toBe(4);
    });

    it('should fall back to page 1 when both page and current are absent', () => {
      component.onSysRuleFunctionsPageChange({ detail: {} } as unknown as CustomEvent);
      expect(component.sysRuleFunctionsPage).toBe(1);
    });

    it('should fall back to page 1 when event.detail is nullish', () => {
      component.onSysRuleFunctionsPageChange({} as unknown as CustomEvent);
      expect(component.sysRuleFunctionsPage).toBe(1);
    });
  });

  describe('removeSysRuleFunction', () => {
    it('should splice out the matching row and detect changes', () => {
      const row1 = { Function: 'A' };
      const row2 = { Function: 'B' };
      component.sysRuleFunctionsDetails = { functions: [row1, row2] } as any;
      spyOn(component['sysRuleCdRef'], 'detectChanges');
      component.removeSysRuleFunction(row1);
      expect(component.sysRuleFunctionsDetails.functions).toEqual([row2]);
      expect(component['sysRuleCdRef'].detectChanges).toHaveBeenCalled();
    });

    it('should do nothing when the row is not found', () => {
      const row1 = { Function: 'A' };
      component.sysRuleFunctionsDetails = { functions: [row1] } as any;
      spyOn(component['sysRuleCdRef'], 'detectChanges');
      component.removeSysRuleFunction({ Function: 'Missing' });
      expect(component.sysRuleFunctionsDetails.functions).toEqual([row1]);
      expect(component['sysRuleCdRef'].detectChanges).not.toHaveBeenCalled();
    });

    it('should do nothing when sysRuleFunctionsDetails is undefined', () => {
      component.sysRuleFunctionsDetails = undefined;
      expect(() => component.removeSysRuleFunction({})).not.toThrow();
    });
  });

  describe('addSysRuleFunctionRow', () => {
    it('should initialize sysRuleFunctionsDetails when absent, unshift a blank row, and reset to page 1', () => {
      component.sysRuleFunctionsDetails = undefined;
      component.sysRuleFunctionsPage = 3;
      spyOn(component['sysRuleCdRef'], 'detectChanges');
      component.addSysRuleFunctionRow();
      expect(component.sysRuleFunctionsDetails.title).toBe('Rule Functions');
      expect(component.sysRuleFunctionsDetails.functions.length).toBe(1);
      expect(component.sysRuleFunctionsPage).toBe(1);
      expect(component['sysRuleCdRef'].detectChanges).toHaveBeenCalled();
    });

    it('should unshift a blank row at the beginning of existing functions', () => {
      const existing = { Function: 'Existing' };
      component.sysRuleFunctionsDetails = { title: 'Rule Functions', functions: [existing] } as any;
      spyOn(component['sysRuleCdRef'], 'detectChanges');
      component.addSysRuleFunctionRow();
      expect(component.sysRuleFunctionsDetails.functions[1]).toBe(existing);
      expect(component.sysRuleFunctionsDetails.functions[0].Function).toBe('');
    });
  });

  describe('closeSysRuleFunctionsSidebar', () => {
    it('should set the sys rule functions sidebar status to false', () => {
      component.closeSysRuleFunctionsSidebar();
      expect(sidebarCommentsServiceMock.setSysRuleFunctionsSidebarStatus).toHaveBeenCalledWith(false);
    });
  });
});
