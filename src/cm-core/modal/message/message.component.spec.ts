import { ComponentFixture, TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from './message.component';

describe('MessageComponent', () => {
  let component: MessageComponent;
  let fixture: ComponentFixture<MessageComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;

  beforeEach(async () => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      declarations: [MessageComponent],
      providers: [{ provide: BsModalRef, useValue: mockModalRef }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MessageComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set formsaved to false', () => {
      component.ngOnInit();
      expect(component.formsaved).toBeFalse();
    });

    it('should not start timeout subscription when idle is false', () => {
      component.idle = false;
      component.ngOnInit();
      expect(component.timeoutSubscription).toBeUndefined();
    });

    it('should start countdown when idle is true', fakeAsync(() => {
      component.idle = true;
      component.timeoutWarning = 5;
      component.ngOnInit();

      tick(1000);
      expect(component.message).toContain('4 seconds');

      tick(1000);
      expect(component.message).toContain('3 seconds');

      // Clean up
      component.timeoutSubscription.unsubscribe();
      discardPeriodicTasks();
    }));

    it('should time out and close when countdown reaches zero', fakeAsync(() => {
      component.idle = true;
      component.timeoutWarning = 2;
      component.ngOnInit();

      tick(3000);

      expect(component.timedOut).toBeTrue();
      expect(component.formclosed).toBeTrue();
      expect(mockModalRef.hide).toHaveBeenCalled();

      discardPeriodicTasks();
    }));
  });

  describe('ngOnDestroy', () => {
    it('should close the form', () => {
      component.ngOnDestroy();
      expect(component.formclosed).toBeTrue();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should unsubscribe timeout subscription if active', fakeAsync(() => {
      component.idle = true;
      component.timeoutWarning = 60;
      component.ngOnInit();
      tick(1000);

      const unsubSpy = spyOn(component.timeoutSubscription, 'unsubscribe').and.callThrough();
      component.ngOnDestroy();

      expect(unsubSpy).toHaveBeenCalled();
      discardPeriodicTasks();
    }));

    it('should handle no timeout subscription', () => {
      component.timeoutSubscription = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should handle already closed subscription', fakeAsync(() => {
      component.idle = true;
      component.timeoutWarning = 60;
      component.ngOnInit();
      tick(1000);
      component.timeoutSubscription.unsubscribe();

      // Should not throw when subscription is already closed
      expect(() => component.ngOnDestroy()).not.toThrow();
      discardPeriodicTasks();
    }));
  });

  describe('getIcon', () => {
    it('should return success icon', () => {
      component.icon = MessageIcon.success;
      expect(component.getIcon()).toBe('si-success-outline');
    });

    it('should return info icon', () => {
      component.icon = MessageIcon.info;
      expect(component.getIcon()).toBe('si-info-square');
    });

    it('should return warning icon', () => {
      component.icon = MessageIcon.warning;
      expect(component.getIcon()).toBe('si-alert-diamond');
    });

    it('should return error icon', () => {
      component.icon = MessageIcon.error;
      expect(component.getIcon()).toBe('si-alert-triangle');
    });

    it('should return exit icon', () => {
      component.icon = MessageIcon.exit;
      expect(component.getIcon()).toBe('si-log-out');
    });

    it('should return default icon for unknown type', () => {
      component.icon = 'unknown' as MessageIcon;
      expect(component.getIcon()).toBe('si-help-circle');
    });
  });

  describe('getIconName (static)', () => {
    it('should return correct icon for each type', () => {
      expect(MessageComponent.getIconName(MessageIcon.success)).toBe('si-success-outline');
      expect(MessageComponent.getIconName(MessageIcon.info)).toBe('si-info-square');
      expect(MessageComponent.getIconName(MessageIcon.warning)).toBe('si-alert-diamond');
      expect(MessageComponent.getIconName(MessageIcon.error)).toBe('si-alert-triangle');
      expect(MessageComponent.getIconName(MessageIcon.exit)).toBe('si-log-out');
    });
  });

  describe('clickAction', () => {
    it('should call save when action is save', () => {
      spyOn(component, 'save');
      component.clickAction(0, MessageAction.save);
      expect(component.save).toHaveBeenCalledWith(0);
    });

    it('should call close when action is close', () => {
      spyOn(component, 'close');
      component.clickAction(0, MessageAction.close);
      expect(component.close).toHaveBeenCalled();
    });

    it('should emit actionClicked with the button value when action is action, without hiding the modal', () => {
      component.responseButtons = [
        { text: 'Copy as text', value: 'copy', buttonType: MessageButtonType.tertiary, action: MessageAction.action },
      ];
      const emitSpy = spyOn(component.actionClicked, 'emit');
      spyOn(component, 'save');
      spyOn(component, 'close');

      component.clickAction(0, MessageAction.action);

      expect(emitSpy).toHaveBeenCalledWith('copy');
      expect(component.save).not.toHaveBeenCalled();
      expect(component.close).not.toHaveBeenCalled();
      expect(mockModalRef.hide).not.toHaveBeenCalled();
    });

    it('should emit the correct value for an action button at a non-zero index', () => {
      component.responseButtons = [
        { text: 'Close', value: 'close', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Copy as text', value: 'copy', buttonType: MessageButtonType.tertiary, action: MessageAction.action },
      ];
      const emitSpy = spyOn(component.actionClicked, 'emit');

      component.clickAction(1, MessageAction.action);

      expect(emitSpy).toHaveBeenCalledWith('copy');
    });
  });

  describe('save', () => {
    it('should set value, formsaved, formclosed and hide modal', () => {
      component.responseButtons = [
        { text: 'Save', value: 'save', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ];

      component.save(0);

      expect(component.value).toBe('save');
      expect(component.formsaved).toBeTrue();
      expect(component.formclosed).toBeTrue();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should set correct value for different button index', () => {
      component.responseButtons = [
        { text: 'Cancel', value: 'cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Delete', value: 'delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ];

      component.save(1);

      expect(component.value).toBe('delete');
    });
  });

  describe('close', () => {
    it('should set formclosed and hide modal', () => {
      component.close();

      expect(component.formclosed).toBeTrue();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should not set formsaved', () => {
      component.close();
      expect(component.formsaved).toBeNull();
    });
  });

  describe('default property values', () => {
    it('should have default title', () => {
      expect(component.title).toBe('');
    });

    it('should have default message', () => {
      expect(component.message).toBe(' ');
    });

    it('should have default icon', () => {
      expect(component.icon).toBe(MessageIcon.info);
    });

    it('should have default iconDisplay', () => {
      expect(component.iconDisplay).toBeTrue();
    });

    it('should have default responseButtons', () => {
      expect(component.responseButtons.length).toBe(1);
      expect(component.responseButtons[0].text).toBe('Save');
    });

    it('should have default value', () => {
      expect(component.value).toBe('');
    });

    it('should have default formsaved', () => {
      expect(component.formsaved).toBeNull();
    });

    it('should have default formclosed', () => {
      expect(component.formclosed).toBeFalse();
    });

    it('should have default idle', () => {
      expect(component.idle).toBeFalse();
    });

    it('should have default timeoutWarning', () => {
      expect(component.timeoutWarning).toBe(60);
    });

    it('should have default timedOut', () => {
      expect(component.timedOut).toBeFalse();
    });
  });

  describe('MessageIcon enum', () => {
    it('should have correct values', () => {
      expect(MessageIcon.warning).toBe('warning');
      expect(MessageIcon.error).toBe('error');
      expect(MessageIcon.success).toBe('success');
      expect(MessageIcon.info).toBe('info');
      expect(MessageIcon.exit).toBe('exit');
    });
  });

  describe('MessageButtonType enum', () => {
    it('should have correct values', () => {
      expect(MessageButtonType.primary).toBe('primary');
      expect(MessageButtonType.secondary).toBe('secondary');
      expect(MessageButtonType.tertiary).toBe('tertiary');
    });
  });

  describe('MessageAction enum', () => {
    it('should have correct values', () => {
      expect(MessageAction.save).toBe('save');
      expect(MessageAction.close).toBe('close');
      expect(MessageAction.action).toBe('action');
    });
  });

  describe('actionClicked output', () => {
    it('should be an EventEmitter that subscribers can observe', () => {
      let emittedValue: string | undefined;
      component.actionClicked.subscribe((value) => (emittedValue = value));

      component.actionClicked.emit('copy');

      expect(emittedValue).toBe('copy');
    });
  });
});
