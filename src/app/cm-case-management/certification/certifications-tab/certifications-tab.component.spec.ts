import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CertificationsTabComponent } from './certifications-tab.component';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { AuthService, CoreService, PatientService, WorklistService } from 'projects/cm-midas-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { AuthenticationService } from 'src/app/cm-services/public-api';
import { FormControl, FormGroup } from '@angular/forms';

// describe('CertificationsTabComponent', () => {
//   let component: CertificationsTabComponent;
//   let fixture: ComponentFixture<CertificationsTabComponent>;

//   beforeEach(async () => {
//     await TestBed.configureTestingModule({
//       imports: [
//         CertificationsTabComponent,
//         CmCoreModule,
//         CommonModule,
//         ToastrModule.forRoot(),
//         NgIdleKeepaliveModule.forRoot(),
//       ],
//       providers: [PatientService, CoreService, AuthenticationService, AuthService, WorklistService],
//     }).compileComponents();
//     fixture = TestBed.createComponent(CertificationsTabComponent);
//     component = fixture.componentInstance;
//     component.theForm = new FormGroup({
//       DateOfReview: new FormControl(''),
//       TimeOfReview: new FormControl(''),
//       CareDate: new FormControl(''),
//       LevelOfCare: new FormControl(''),
//       ReviewCategory: new FormControl(''),
//       ReviewedBy: new FormControl(''),
//       ReviewLocation: new FormControl(''),
//       SeverityOfIllness: new FormControl(''),
//       IntensityOfService: new FormControl(''),
//       Completed: new FormControl(''),
//     });
//   });

//   it('should create', () => {
//     expect(component).toBeTruthy();
//   });

//   it('should call ngAfterViewInit', () => {
//     component.ngAfterViewInit();
//     expect(component.ngAfterViewInit).toBeDefined();
//   });

//   describe('closeRowExpansion', () => {
//     it('should click the element with correct id', () => {
//       const index = 1;
//       const btnId = 'cm_rowId1';
//       const mockElement = document.createElement('button');
//       spyOn(mockElement, 'click');

//       component.elementRef = {
//         nativeElement: {
//           querySelector: jasmine.createSpy('querySelector').and.returnValue(mockElement),
//         },
//       };

//       component.closeRowExpansion(index);
//       expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith(`#${btnId}`);
//       expect(mockElement.click).toHaveBeenCalled();
//     });
//   });

//   describe('onRowExpand', () => {
//     it('should set isExpanded to true if isTabDevice is true and state is true', () => {
//       component.isTabDevice = true;
//       component.onRowExpand(true);
//       expect(component.isExpanded).toBe(true);
//     });

//     it('should set isExpanded to false if isTabDevice is true and state is false', () => {
//       component.isTabDevice = true;
//       component.onRowExpand(false);
//       expect(component.isExpanded).toBe(false);
//     });

//     it('should set isExpanded to false if isTabDevice is false and state is true', () => {
//       component.isTabDevice = false;
//       component.onRowExpand(true);
//       expect(component.isExpanded).toBe(false);
//     });

//     it('should set isExpanded to false if isTabDevice is false and state is false', () => {
//       component.isTabDevice = false;
//       component.onRowExpand(false);
//       expect(component.isExpanded).toBe(false);
//     });
//   });
// });
