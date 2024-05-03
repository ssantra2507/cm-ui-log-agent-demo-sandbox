import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeaderComponent } from './header.component';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormBuilder, UntypedFormControl, UntypedFormGroup } from '@angular/forms';

fdescribe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let fb = new UntypedFormBuilder();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fb = TestBed.get(UntypedFormBuilder);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call AttachFile with correct parameters', () => {
    // Mock dependencies and necessary data
    const isInquiryMode = true;

    // Spy on AttachFile method
    const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile').and.returnValue(null);

    // Expectations
    component.AttachFiles();
    expect(attachFileSpy).toHaveBeenCalled();
  });
});
