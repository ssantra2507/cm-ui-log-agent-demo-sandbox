import { async, ComponentFixture, fakeAsync, TestBed } from '@angular/core/testing';

import { ProgressSpinnerComponent } from './progress-spinner.component';
import { LoaderService } from 'src/app/cm-services/core/loader.service';

describe('ProgressSpinnerComponent', () => {
  let component: ProgressSpinnerComponent;
  let fixture: ComponentFixture<ProgressSpinnerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ProgressSpinnerComponent],
      providers: [LoaderService],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ProgressSpinnerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('#isLoading', fakeAsync(() => {
    const mockservice = new LoaderService();
    mockservice.isLoading.subscribe((res) => {
      fixture.detectChanges();
      expect(res).toEqual(false);
    });
  }));
});
