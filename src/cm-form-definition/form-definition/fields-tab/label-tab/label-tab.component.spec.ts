import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LabelTabComponent } from './label-tab.component';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { AuthService, CoreService, Dictionary, FocusService, RDEService } from 'projects/cm-midas-api';

describe('LabelTabComponent', () => {
  let component: LabelTabComponent;
  let fixture: ComponentFixture<LabelTabComponent>;
  let customValidators: CMValidators;
  let FunctionCode: Dictionary;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [LabelTabComponent],
      imports: [HttpClientTestingModule],
      providers: [CMValidators, RDEService, CoreService, FocusService, AuthService],
    }).compileComponents();
  });
  beforeEach(() => {
    fixture = TestBed.createComponent(LabelTabComponent);
    component = fixture.componentInstance;
    customValidators = TestBed.inject(CMValidators);
    fixture.detectChanges();
  });
});
