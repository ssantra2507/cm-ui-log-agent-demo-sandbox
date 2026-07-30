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
});
