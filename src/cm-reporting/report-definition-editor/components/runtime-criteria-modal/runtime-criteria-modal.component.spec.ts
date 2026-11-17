import { Component, forwardRef, input, ChangeDetectionStrategy } from '@angular/core';
import { By } from '@angular/platform-browser';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { ReportSelectionCriteriaComponent } from 'src/cm-reporting/report-selection-criteria/report-selection-criteria.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RuntimeCriteriaModalComponent, RuntimeCriteriaModalTestIds } from './runtime-criteria-modal.component';

@Component({
  selector: 'cm-report-selection-criteria',
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: ReportSelectionCriteriaComponent, useExisting: forwardRef(() => CriteriaStubComponent) }],
})
class CriteriaStubComponent {
  reportType = input<string>('');
  parameters = input<ReporTrackReportParameter[]>([]);
  compileAttempted = input<boolean>(false);
  valid = true;
  isValid = jasmine.createSpy('isValid').and.callFake(() => this.valid);
  buildPayload = jasmine.createSpy('buildPayload');
}

describe('RuntimeCriteriaModalComponent (legacy Reporting/ParameterAsk.vb)', () => {
  let fixture: ComponentFixture<RuntimeCriteriaModalComponent>;
  let component: RuntimeCriteriaModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let stub: CriteriaStubComponent;
  let toastService: jasmine.SpyObj<ToastNotificationService>;

  const asked = { Name: 'Asked' } as unknown as ReporTrackReportParameter;
  const fixed = { Name: 'Fixed' } as unknown as ReporTrackReportParameter;

  const byId = (id: string): HTMLElement | null => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    toastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    await TestBed.configureTestingModule({
      imports: [RuntimeCriteriaModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: ToastNotificationService, useValue: toastService },
      ],
    })
      .overrideComponent(RuntimeCriteriaModalComponent, { set: { imports: [CriteriaStubComponent] } })
      .compileComponents();

    fixture = TestBed.createComponent(RuntimeCriteriaModalComponent);
    component = fixture.componentInstance;
    component.name = 'My Report';
    component.parameters = [asked];
    fixture.detectChanges();
    stub = fixture.debugElement.query(By.directive(CriteriaStubComponent)).componentInstance;
    stub.isValid.calls.reset();
    stub.buildPayload.and.returnValue({ parameters: [asked], predefined: [fixed] });
  });

  it('starts unsubmitted and titles the dialog with the name', () => {
    expect(component.submitted()).toBeFalse();
    expect((fixture.nativeElement as HTMLElement).querySelector('.mainTitle')?.textContent).toContain('Selection Criteria - My Report');
  });

  it('hands the shared criteria component the parameters, report type and compile flag', () => {
    expect(stub.parameters()).toEqual([asked]);
    expect(stub.reportType()).toBe('ReporTrack Report');
    expect(stub.compileAttempted()).toBeFalse();
  });

  describe('run', () => {
    it('when invalid marks submitted, emits nothing and stays open', () => {
      stub.valid = false;
      const spy = jasmine.createSpy('confirmed');
      component.confirmed.subscribe(spy);
      component.run();
      fixture.detectChanges();
      expect(component.submitted()).toBeTrue();
      expect(stub.compileAttempted()).toBeTrue();
      expect(stub.buildPayload).not.toHaveBeenCalled();
      expect(spy).not.toHaveBeenCalled();
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('when invalid shows the "Cannot Run Report" error toast', () => {
      stub.valid = false;
      component.run();
      expect(toastService.genericToast).toHaveBeenCalledOnceWith('Cannot Run Report', 'One or more problems found', 'error');
    });

    it('when valid emits answered then predefined parameters and hides', () => {
      const spy = jasmine.createSpy('confirmed');
      component.confirmed.subscribe(spy);
      component.run();
      expect(spy).toHaveBeenCalledOnceWith([asked, fixed]);
      expect(modalRef.hide).toHaveBeenCalled();
      expect(toastService.genericToast).not.toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('hides without emitting', () => {
      const spy = jasmine.createSpy('confirmed');
      component.confirmed.subscribe(spy);
      component.close();
      expect(modalRef.hide).toHaveBeenCalled();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('template', () => {
    it('Run button triggers run()', () => {
      const runSpy = spyOn(component, 'run');
      byId(RuntimeCriteriaModalTestIds.run)?.click();
      expect(runSpy).toHaveBeenCalled();
    });

    it('Cancel and the close icon hide the modal', () => {
      byId(RuntimeCriteriaModalTestIds.cancel)?.click();
      byId(RuntimeCriteriaModalTestIds.close)?.click();
      expect(modalRef.hide).toHaveBeenCalledTimes(2);
    });
  });

  it('completes confirmed on destroy', () => {
    const done = jasmine.createSpy('complete');
    component.confirmed.subscribe({ complete: done });
    fixture.destroy();
    expect(done).toHaveBeenCalled();
  });
});
