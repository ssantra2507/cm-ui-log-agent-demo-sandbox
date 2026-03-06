import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { CrosstabSidebarComponent } from './crosstab-sidebar.component';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { of } from 'rxjs';

describe('CrosstabSidebarComponent', () => {
  let component: CrosstabSidebarComponent;
  let fixture: ComponentFixture<CrosstabSidebarComponent>;
  let mockSidebarService: jasmine.SpyObj<SidebarCommentsService>;

  beforeEach(async () => {
    mockSidebarService = jasmine.createSpyObj('SidebarCommentsService', [
      'getCrossTabSidebarStatus',
      'getCrossTabDetails',
      'setCrossTabSidebarStatus',
    ]);
    mockSidebarService.getCrossTabSidebarStatus.and.returnValue(of(false));
    mockSidebarService.getCrossTabDetails.and.returnValue(of(null));

    await TestBed.configureTestingModule({
      imports: [CrosstabSidebarComponent, ReactiveFormsModule],
      providers: [{ provide: SidebarCommentsService, useValue: mockSidebarService }],
    }).compileComponents();

    fixture = TestBed.createComponent(CrosstabSidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with sidebar hidden', () => {
    expect(component.showSidebar).toBeFalse();
  });

  it('should close sidebar when closeSidebar is called', () => {
    component.closeSidebar();
    expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
  });
});
