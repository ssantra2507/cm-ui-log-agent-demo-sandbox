import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FooterComponent } from './footer.component';

describe('EmergencyRoom FooterComponent', () => {
    let component: FooterComponent;
    let fixture: ComponentFixture<FooterComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [FooterComponent],
            schemas: [NO_ERRORS_SCHEMA],
        }).compileComponents();

        fixture = TestBed.createComponent(FooterComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    describe('INITIAL STATE', () => {
        it('should have isInquiry undefined by default', () => {
            expect(component.isInquiry).toBeUndefined();
        });

        // AB#1709891 — Save / Save & close must be enabled by default, consistent with
        // the other modules. A truthy default here would re-introduce the defect.
        it('should have disabledStatus default to false so Save buttons are enabled by default', () => {
            expect(component.disabledStatus).toBeFalse();
        });

        it('should have saveCallback as EventEmitter', () => {
            expect(component.saveCallback).toBeDefined();
        });

        it('should have cancelCallback as EventEmitter', () => {
            expect(component.cancelCallback).toBeDefined();
        });
    });

    describe('INPUTS', () => {
        it('should accept isInquiry true', () => {
            component.isInquiry = true;
            expect(component.isInquiry).toBeTrue();
        });

        it('should accept isInquiry false', () => {
            component.isInquiry = false;
            expect(component.isInquiry).toBeFalse();
        });

        it('should accept disabledStatus true', () => {
            component.disabledStatus = true;
            expect(component.disabledStatus).toBeTrue();
        });
    });

    describe('RENDERED BUTTONS', () => {
        // AB#1709891 — regression guard: with the default inputs (entry mode, nothing
        // in flight) both Save buttons must render without the disabled attribute.
        it('should render Save and Save & close enabled by default in entry mode', () => {
            fixture.componentRef.setInput('isInquiry', false);
            fixture.detectChanges();

            const saveAndClose = fixture.nativeElement.querySelector('sympl-primary-button');
            const save = fixture.nativeElement.querySelector('sympl-secondary-button');

            expect(saveAndClose).toBeTruthy();
            expect(save).toBeTruthy();
            expect(saveAndClose.getAttribute('disabled')).toBeFalsy();
            expect(save.getAttribute('disabled')).toBeFalsy();
        });

        it('should not render the entry-mode buttons when isInquiry is true', () => {
            fixture.componentRef.setInput('isInquiry', true);
            fixture.detectChanges();

            expect(fixture.nativeElement.querySelector('sympl-primary-button')).toBeNull();
            expect(fixture.nativeElement.querySelector('sympl-tertiary-button')).toBeNull();
        });
    });

    describe('saveForm', () => {
        it('should emit saveCallback with true when action is true (save and close)', () => {
            const emitSpy = spyOn(component.saveCallback, 'emit');
            component.saveForm(true);
            expect(emitSpy).toHaveBeenCalledWith(true);
        });

        it('should emit saveCallback with false when action is false (save only)', () => {
            const emitSpy = spyOn(component.saveCallback, 'emit');
            component.saveForm(false);
            expect(emitSpy).toHaveBeenCalledWith(false);
        });
    });

    describe('cancelForm', () => {
        it('should emit cancelCallback when called', () => {
            const emitSpy = spyOn(component.cancelCallback, 'emit');
            component.cancelForm();
            expect(emitSpy).toHaveBeenCalled();
        });
    });
});
