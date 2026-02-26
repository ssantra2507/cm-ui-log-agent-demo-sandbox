import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { EditTitleModalComponent } from './edit-title-modal.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

describe('EditTitleModalComponent', () => {
  let component: EditTitleModalComponent;
  let fixture: ComponentFixture<EditTitleModalComponent>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;

  beforeEach(async () => {
    const toastServiceSpy = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'successToast']);

    await TestBed.configureTestingModule({
      imports: [EditTitleModalComponent, ReactiveFormsModule],
      providers: [{ provide: ToastNotificationService, useValue: toastServiceSpy }],
    }).compileComponents();

    fixture = TestBed.createComponent(EditTitleModalComponent);
    component = fixture.componentInstance;
    toastService = TestBed.inject(ToastNotificationService) as jasmine.SpyObj<ToastNotificationService>;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should create 3 form groups on initialization', () => {
    expect(component.tabForms.length).toBe(3);
  });

  it('should initialize all forms with default values', () => {
    component.ngOnInit();

    component.tabForms.forEach((form) => {
      expect(form.getRawValue().titleText).toBe('');
      expect(form.getRawValue().textColor).toBe('#292e35');
      expect(form.getRawValue().fontFamily).toBe('Lato');
      expect(form.pristine).toBe(true);
      expect(form.untouched).toBe(true);
    });
  });

  it('should initialize forms with provided initial data', () => {
    component.initialData = [
      { titleText: 'Test Title 1', textColor: '#ff0000', fontFamily: 'Arial' },
      { titleText: 'Test Title 2', textColor: '#00ff00', fontFamily: 'Georgia' },
      { titleText: 'Test Title 3', textColor: '#0000ff', fontFamily: 'Verdana' },
    ];

    component.ngOnInit();

    expect(component.tabForms[0].get('titleText')?.value).toBe('Test Title 1');
    expect(component.tabForms[0].getRawValue().textColor).toBe('#ff0000');
    expect(component.tabForms[0].getRawValue().fontFamily).toBe('Arial');

    expect(component.tabForms[1].get('titleText')?.value).toBe('Test Title 2');
    expect(component.tabForms[2].get('titleText')?.value).toBe('Test Title 3');
  });

  it('should mark all tab titleText as optional', () => {
    component.ngOnInit();

    component.tabForms[0].get('titleText')?.setValue('');
    component.tabForms[1].get('titleText')?.setValue('');
    component.tabForms[2].get('titleText')?.setValue('');

    expect(component.tabForms[0].get('titleText')?.hasError('required')).toBe(false);
    expect(component.tabForms[1].get('titleText')?.hasError('required')).toBe(false);
    expect(component.tabForms[2].get('titleText')?.hasError('required')).toBe(false);
  });

  it('should disable textColor and fontFamily fields when titleText is empty', () => {
    component.initialData = [
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    ];
    component.ngOnInit();

    component.tabForms.forEach((form) => {
      expect(form.get('textColor')?.disabled).toBe(true);
      expect(form.get('fontFamily')?.disabled).toBe(true);
    });
  });

  it('should enable textColor and fontFamily fields when titleText has value', () => {
    component.initialData = [
      { titleText: 'Test', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    ];
    component.ngOnInit();

    expect(component.tabForms[0].get('textColor')?.disabled).toBe(false);
    expect(component.tabForms[0].get('fontFamily')?.disabled).toBe(false);
    expect(component.tabForms[1].get('textColor')?.disabled).toBe(true);
    expect(component.tabForms[2].get('textColor')?.disabled).toBe(true);
  });

  it('should update form value and mark as dirty when value changes', () => {
    component.ngOnInit();
    component.updateFormValue(0, 'titleText', 'New Title');

    expect(component.tabForms[0].get('titleText')?.value).toBe('New Title');
    expect(component.tabForms[0].dirty).toBe(true);
  });

  it('should not mark form as dirty when value does not change', () => {
    component.initialData = [
      { titleText: 'Same Title', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    ];
    component.ngOnInit();

    component.updateFormValue(0, 'titleText', 'Same Title');

    expect(component.tabForms[0].dirty).toBe(false);
  });

  it('should enable fields when titleText is entered', () => {
    component.ngOnInit();

    expect(component.tabForms[0].get('textColor')?.disabled).toBe(true);
    expect(component.tabForms[0].get('fontFamily')?.disabled).toBe(true);

    component.updateFormValue(0, 'titleText', 'Test Title');

    expect(component.tabForms[0].get('textColor')?.disabled).toBe(false);
    expect(component.tabForms[0].get('fontFamily')?.disabled).toBe(false);
  });

  it('should disable fields when titleText is cleared', () => {
    component.initialData = [
      { titleText: 'Test', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    ];
    component.ngOnInit();

    expect(component.tabForms[0].get('textColor')?.disabled).toBe(false);

    component.updateFormValue(0, 'titleText', '');

    expect(component.tabForms[0].get('textColor')?.disabled).toBe(true);
    expect(component.tabForms[0].get('fontFamily')?.disabled).toBe(true);
  });

  it('should format hex color by adding # prefix and converting to lowercase', () => {
    component.initialData = [
      { titleText: 'Test', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    ];
    component.ngOnInit();

    component.updateFormValue(0, 'textColor', 'ABC123');

    expect(component.tabForms[0].get('textColor')?.value).toBe('#abc123');
  });

  it('should mark all forms as pristine and untouched when open is called', () => {
    component.ngOnInit();
    component.tabForms.forEach((form) => {
      form.markAsDirty();
      form.markAsTouched();
    });

    // Mock the modal element
    component.modalRef = {
      nativeElement: { open: jasmine.createSpy('open') },
    } as any;

    component.open();

    component.tabForms.forEach((form) => {
      expect(form.pristine).toBe(true);
      expect(form.untouched).toBe(true);
    });
    expect(component.modalRef.nativeElement.open).toHaveBeenCalled();
  });

  it('should emit array of data and close modal when onSave is called with valid forms', () => {
    spyOn(component.saveData, 'emit');
    component.initialData = [
      { titleText: 'Test 1', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: 'Test 2', textColor: '#ff0000', fontFamily: 'Arial' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    ];
    component.ngOnInit();
    component.tabForms[0].markAsDirty();

    // Mock the modal element
    component.modalRef = {
      nativeElement: { close: jasmine.createSpy('close') },
    } as any;

    component.onSave();

    expect(component.saveData.emit).toHaveBeenCalledWith([
      { titleText: 'Test 1', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: 'Test 2', textColor: '#ff0000', fontFamily: 'Arial' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    ]);
    expect(toastService.successToast).toHaveBeenCalled();
    expect(component.modalRef.nativeElement.close).toHaveBeenCalled();
  });

  it('should allow saving with blank titleText in all tabs', () => {
    spyOn(component.saveData, 'emit');
    component.ngOnInit();
    component.tabForms[0].get('titleText')?.setValue('');
    component.tabForms[1].get('titleText')?.setValue('');
    component.tabForms[2].get('titleText')?.setValue('');
    component.tabForms[0].markAsDirty();

    // Mock the modal element
    component.modalRef = {
      nativeElement: { close: jasmine.createSpy('close') },
    } as any;

    component.onSave();

    expect(component.saveData.emit).toHaveBeenCalledWith([
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    ]);
    expect(toastService.successToast).toHaveBeenCalled();
    expect(component.modalRef.nativeElement.close).toHaveBeenCalled();
  });

  it('should show error toast when any form is invalid', () => {
    component.initialData = [
      { titleText: 'Test', textColor: 'invalid-color', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    ];
    component.ngOnInit();
    component.tabForms[0].markAsDirty();

    component.onSave();

    expect(toastService.ErrorToast).toHaveBeenCalledWith('Validation Error', 'Please fix the errors in all tabs');
  });

  it('should reset all forms and close modal when onCancel is called', () => {
    component.initialData = [
      { titleText: 'Original 1', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: 'Original 2', textColor: '#ff0000', fontFamily: 'Arial' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    ];
    component.ngOnInit();
    component.tabForms[0].get('titleText')?.setValue('Changed');
    component.tabForms[0].markAsDirty();

    // Mock the modal element
    component.modalRef = {
      nativeElement: { close: jasmine.createSpy('close') },
    } as any;

    component.onCancel();

    expect(component.tabForms[0].get('titleText')?.value).toBe('Original 1');
    expect(component.tabForms[0].pristine).toBe(true);
    expect(component.tabForms[0].untouched).toBe(true);
    expect(component.modalRef.nativeElement.close).toHaveBeenCalled();
  });

  it('should return true for isAnyFormDirty when at least one form is dirty', () => {
    component.ngOnInit();
    component.tabForms[1].markAsDirty();

    expect(component.isAnyFormDirty).toBe(true);
  });

  it('should return false for isAnyFormDirty when all forms are pristine', () => {
    component.ngOnInit();

    expect(component.isAnyFormDirty).toBe(false);
  });

  it('should return true for areAllFormsValid when all forms are valid', () => {
    component.initialData = [
      { titleText: 'Test 1', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    ];
    component.ngOnInit();

    expect(component.areAllFormsValid).toBe(true);
  });

  it('should return false for areAllFormsValid when any form is invalid', () => {
    component.initialData = [
      { titleText: 'Test', textColor: 'invalid-color', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
      { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    ];
    component.ngOnInit();

    expect(component.areAllFormsValid).toBe(false);
  });
});
