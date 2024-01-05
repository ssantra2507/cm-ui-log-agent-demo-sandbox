import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { MessageComponent } from './message.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { RouterTestingModule } from '@angular/router/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ModalModule } from 'ngx-bootstrap/modal';

describe('MessageComponent', () => {
  let component: MessageComponent;
  let fixture: ComponentFixture<MessageComponent>;
  let modalRef: BsModalRef;
  let spy: any;
  const responseButtons = [{ text: 'Save', value: 'save', class: '' }];

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [MessageComponent],
      imports: [HttpClientTestingModule, RouterTestingModule, NgIdleKeepaliveModule.forRoot(), ModalModule.forRoot()],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [BsModalService, BsModalRef],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(MessageComponent);
    component = fixture.componentInstance;
    modalRef = TestBed.get(BsModalRef);
    fixture.detectChanges();
  });

  afterEach(() => {
    modalRef = null;
    component = null;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('ngOnInit test', () => {
    expect(component.formsaved).toBeFalsy();
  });

  function iconGetIconLogic(icon: string = 'info') {
    const response =
      'message-circle-' +
      icon +
      ' ' +
      (icon === 'success'
        ? 'fa-check'
        : icon === 'info'
        ? 'fa-info'
        : icon === 'warning'
        ? 'fa-exclamation'
        : icon === 'error'
        ? 'fa-times'
        : icon === 'exit'
        ? 'fa-sign-out-alt'
        : 'fa-question');
    return { icon, response };
  }
  function iconTestResult(icon: string = 'info') {
    const iconConfig: { icon: any; response: any } = iconGetIconLogic(icon);
    component.icon = iconConfig.icon;
    expect(component.getIcon()).toEqual(iconConfig.response);
  }

  it('getIcon default test', () => {
    iconTestResult();
  });

  it('getIcon info test', () => {
    iconTestResult('info');
  });

  it('getIcon warning test', () => {
    iconTestResult('warning');
  });

  it('getIcon error test', () => {
    iconTestResult('error');
  });

  it('getIcon success test', () => {
    iconTestResult('success');
  });

  it('getIcon exit test', () => {
    iconTestResult('exit');
  });

  it('getIcon anythingelse test', () => {
    iconTestResult('anythingelse');
  });

  it('save test', () => {
    spy = spyOn(modalRef, 'hide');
    component.save(0);
    expect(component.responseButtons).toEqual(responseButtons);
    expect(component.formsaved).toBeTruthy();
    expect(spy).toHaveBeenCalled();
  });

  it('close test', () => {
    spy = spyOn(modalRef, 'hide');
    component.close();
    expect(spy).toHaveBeenCalled();
  });

  describe('SCSS Verification', () => {
    it('.warning-heading should have specified typography styles', () => {
      const warningHeadingStyles = getComputedStyle(
        fixture?.debugElement?.nativeElement?.querySelector('.warning-heading')
      );

      expect(warningHeadingStyles.fontFamily).toBe('Lato');
      expect(warningHeadingStyles.fontSize).toBe('20px');
      expect(warningHeadingStyles.lineHeight).toBe('24px');
      expect(warningHeadingStyles.fontWeight).toBe('700');
      expect(warningHeadingStyles.color).toBe('rgb(45, 68, 96)');
    });

    it('.warning-text should have specified typography styles', () => {
      const warningTextStyles = getComputedStyle(fixture?.debugElement?.nativeElement?.querySelector('.warning-text'));

      expect(warningTextStyles.fontFamily).toBe('Lato');
      expect(warningTextStyles.fontSize).toBe('14px');
      expect(warningTextStyles.lineHeight).toBe('24px');
      expect(warningTextStyles.fontWeight).toBe('400');
      expect(warningTextStyles.color).toBe('rgb(41, 46, 53)');
    });
  });
});
