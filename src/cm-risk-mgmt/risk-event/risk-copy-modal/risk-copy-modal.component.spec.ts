import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { RiskCopyModalComponent } from './risk-copy-modal.component';
import { RiskEventService } from 'src/cm-services/public-api';

describe('RiskCopyModalComponent', () => {
  let component: RiskCopyModalComponent;
  let fixture: ComponentFixture<RiskCopyModalComponent>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let riskEventService: jasmine.SpyObj<RiskEventService>;

  beforeEach(async () => {
    modalService = jasmine.createSpyObj('BsModalService', ['hide']);
    riskEventService = jasmine.createSpyObj('RiskEventService', ['setCopyRiskToCompliance']);

    await TestBed.configureTestingModule({
      imports: [RiskCopyModalComponent],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(RiskCopyModalComponent, {
        set: {
          imports: [],
          schemas: [NO_ERRORS_SCHEMA],
          providers: [
            { provide: BsModalService, useValue: modalService },
            { provide: RiskEventService, useValue: riskEventService },
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(RiskCopyModalComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('title and message', () => {
    it('should accept title and message properties', () => {
      component.title = 'Copy to Compliance';
      component.message = 'Are you sure?';

      expect(component.title).toBe('Copy to Compliance');
      expect(component.message).toBe('Are you sure?');
    });
  });

  describe('closeModal', () => {
    it('should call modalService.hide', () => {
      component.closeModal();

      expect(modalService.hide).toHaveBeenCalled();
    });

    it('should handle null modalService gracefully', () => {
      (component as any).modalService = null;

      expect(() => component.closeModal()).not.toThrow();
    });

    it('should handle undefined modalService gracefully', () => {
      (component as any).modalService = undefined;

      expect(() => component.closeModal()).not.toThrow();
    });
  });

  describe('copyRiskToCompliance', () => {
    it('should call setCopyRiskToCompliance with true and then close modal', () => {
      component.copyRiskToCompliance();

      expect(riskEventService.setCopyRiskToCompliance).toHaveBeenCalledWith(true);
      expect(modalService.hide).toHaveBeenCalled();
    });

    it('should call setCopyRiskToCompliance before closing modal', () => {
      const callOrder: string[] = [];
      riskEventService.setCopyRiskToCompliance.and.callFake(() => {
        callOrder.push('setCopyRiskToCompliance');
      });
      modalService.hide.and.callFake(() => {
        callOrder.push('hide');
      });

      component.copyRiskToCompliance();

      expect(callOrder).toEqual(['setCopyRiskToCompliance', 'hide']);
    });
  });
});
