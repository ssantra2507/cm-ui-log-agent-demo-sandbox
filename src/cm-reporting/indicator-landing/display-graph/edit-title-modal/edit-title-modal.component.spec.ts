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

  it('should initialize form with default values', () => {
    component.ngOnInit();

    expect(component.formDashboardDefinition.get('titleText')?.value).toBe('');
    expect(component.formDashboardDefinition.get('textColor')?.value).toBe('#292e35');
    expect(component.formDashboardDefinition.get('fontFamily')?.value).toBe('Lato');
    expect(component.formDashboardDefinition.pristine).toBe(true);
    expect(component.formDashboardDefinition.untouched).toBe(true);
  });

  it('should initialize form with provided initial data', () => {
    component.initialData = {
      titleText: 'Test Title',
      textColor: '#ff0000',
      fontFamily: 'Arial',
    };

    component.ngOnInit();

    expect(component.formDashboardDefinition.get('titleText')?.value).toBe('Test Title');
    expect(component.formDashboardDefinition.get('textColor')?.value).toBe('#ff0000');
    expect(component.formDashboardDefinition.get('fontFamily')?.value).toBe('Arial');
  });

  it('should mark form as invalid when titleText is empty', () => {
    component.ngOnInit();
    component.formDashboardDefinition.get('titleText')?.setValue('');

    expect(component.formDashboardDefinition.get('titleText')?.valid).toBe(false);
    expect(component.formDashboardDefinition.valid).toBe(false);
  });

  it('should mark form as invalid when textColor has invalid hex format', () => {
    component.ngOnInit();
    component.formDashboardDefinition.get('textColor')?.setValue('invalid');

    expect(component.formDashboardDefinition.get('textColor')?.valid).toBe(false);
  });

  it('should mark form as valid when textColor has valid hex format', () => {
    component.ngOnInit();
    component.formDashboardDefinition.get('textColor')?.setValue('#abc123');

    expect(component.formDashboardDefinition.get('textColor')?.valid).toBe(true);
  });

  it('should update form value and mark as dirty when value changes', () => {
    component.ngOnInit();
    component.updateFormValue('titleText', 'New Title');

    expect(component.formDashboardDefinition.get('titleText')?.value).toBe('New Title');
    expect(component.formDashboardDefinition.dirty).toBe(true);
  });

  it('should not mark form as dirty when value does not change', () => {
    component.initialData = { titleText: 'Same Title', textColor: '#292e35', fontFamily: 'Lato' };
    component.ngOnInit();

    component.updateFormValue('titleText', 'Same Title');

    expect(component.formDashboardDefinition.dirty).toBe(false);
  });

  it('should format hex color by adding # prefix and converting to lowercase', () => {
    component.ngOnInit();
    component.updateFormValue('textColor', 'ABC123');

    expect(component.formDashboardDefinition.get('textColor')?.value).toBe('#abc123');
  });

  it('should mark form as pristine and untouched when open is called', () => {
    component.ngOnInit();
    component.formDashboardDefinition.markAsDirty();
    component.formDashboardDefinition.markAsTouched();

    // Mock the modal element
    component.modalRef = {
      nativeElement: { open: jasmine.createSpy('open') },
    } as any;

    component.open();

    expect(component.formDashboardDefinition.pristine).toBe(true);
    expect(component.formDashboardDefinition.untouched).toBe(true);
    expect(component.modalRef.nativeElement.open).toHaveBeenCalled();
  });

  it('should emit saveData and close modal when onSave is called with valid form', () => {
    spyOn(component.saveData, 'emit');
    component.initialData = { titleText: 'Test', textColor: '#292e35', fontFamily: 'Lato' };
    component.ngOnInit();
    component.formDashboardDefinition.markAsDirty(); // Make form dirty so it's valid to save

    // Mock the modal element
    component.modalRef = {
      nativeElement: { close: jasmine.createSpy('close') },
    } as any;

    component.onSave();

    expect(component.saveData.emit).toHaveBeenCalledWith({
      titleText: 'Test',
      textColor: '#292e35',
      fontFamily: 'Lato',
    });
    expect(toastService.successToast).toHaveBeenCalled();
    expect(component.modalRef.nativeElement.close).toHaveBeenCalled();
  });

  it('should show error toast when onSave is called with blank titleText', () => {
    component.ngOnInit();
    component.formDashboardDefinition.get('titleText')?.setValue('   ');
    component.formDashboardDefinition.markAsDirty();

    component.onSave();

    expect(toastService.ErrorToast).toHaveBeenCalledWith(
      'Title Text is required',
      'Please enter a title for the graph'
    );
  });

  it('should reset form and close modal when onCancel is called', () => {
    component.initialData = { titleText: 'Original', textColor: '#292e35', fontFamily: 'Lato' };
    component.ngOnInit();
    component.formDashboardDefinition.get('titleText')?.setValue('Changed');
    component.formDashboardDefinition.markAsDirty();

    // Mock the modal element
    component.modalRef = {
      nativeElement: { close: jasmine.createSpy('close') },
    } as any;

    component.onCancel();

    expect(component.formDashboardDefinition.get('titleText')?.value).toBe('Original');
    expect(component.formDashboardDefinition.pristine).toBe(true);
    expect(component.formDashboardDefinition.untouched).toBe(true);
    expect(component.modalRef.nativeElement.close).toHaveBeenCalled();
  });
});
