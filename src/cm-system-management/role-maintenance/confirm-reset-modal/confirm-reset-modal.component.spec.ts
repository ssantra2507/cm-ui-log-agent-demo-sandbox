import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ConfirmResetModalComponent } from './confirm-reset-modal.component';

describe('ConfirmResetModalComponent', () => {
  let component: ConfirmResetModalComponent;
  let fixture: ComponentFixture<ConfirmResetModalComponent>;
  let modalRefSpy: jasmine.SpyObj<BsModalRef>;

  beforeEach(async () => {
    modalRefSpy = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [ConfirmResetModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRefSpy }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ConfirmResetModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initial state', () => {
    it('should have selectedCount defaulting to 0', () => {
      expect(component.selectedCount).toBe(0);
    });

    it('should have confirmed defaulting to false', () => {
      expect(component.confirmed).toBeFalse();
    });
  });

  describe('roleText getter', () => {
    it('should return singular text when selectedCount is 1', () => {
      component.selectedCount = 1;
      expect(component.roleText).toBe('1 selected role');
    });

    it('should return plural text when selectedCount is greater than 1', () => {
      component.selectedCount = 3;
      expect(component.roleText).toBe('3 selected roles');
    });

    it('should return plural text when selectedCount is 0', () => {
      component.selectedCount = 0;
      expect(component.roleText).toBe('0 selected roles');
    });
  });

  describe('confirm', () => {
    it('should set confirmed to true and call modalRef.hide', () => {
      component.confirm();
      expect(component.confirmed).toBeTrue();
      expect(modalRefSpy.hide).toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    it('should set confirmed to false and call modalRef.hide', () => {
      component.confirmed = true; // set to true first to verify it resets
      component.cancel();
      expect(component.confirmed).toBeFalse();
      expect(modalRefSpy.hide).toHaveBeenCalled();
    });
  });
});
