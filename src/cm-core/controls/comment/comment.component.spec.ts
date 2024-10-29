import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ReactiveFormsModule } from '@angular/forms';
import { CMValidators } from '../../classes/validators';
import { CommentComponent } from './comment.component';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { CoreService as ApiCoreService, AuthService as ApiAuthService, Dictionary, DictFilter } from 'projects/cm-midas-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { of } from 'rxjs';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DictionaryService } from 'src/cm-services/public-api';

describe('CommentComponent', () => {
  let component: CommentComponent;
  let fixture: ComponentFixture<CommentComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [CommentComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        CMValidators,
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        ApiCoreService,
        ApiAuthService,
        CoreService,
        UIControlComponentService
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CommentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('Verify operations for template functionalty', () => {

    it('should set template OID', () => {
      const eventData = {'detail' : 1}
      component.templateValueChange(eventData);
      expect(component?.selectedTemplateOID).toBe(1);
    })

    it('should fetch template dropdown data if all conditions met', () => {
      component.id = 'test';
      const uiService = fixture.debugElement.injector.get(UIControlComponentService);
      const dictService = fixture.debugElement.injector.get(DictionaryService);
      const templateParamsMock = spyOn(
        uiService, 'getTemplateParams'
      ).and.returnValue(of({
        showTemplateSelection: true,
        templateOrigin : Dictionary.HCMCommentsTemplates531,
        templateFunction: 'test',
        filterTemplates: DictFilter.HCMCommentTemplate,
        id: 'test',
        inSidebar:true
      }));

      const dictMock = spyOn(dictService, 'getDictionary').and.returnValue(of({
          "WorkID": 123,
          "PageSize": 50,
          "PageCount": 1,
          "NumResults": 7,
          "CurrentPage": 1,
          "PageItemStart": 1,
          "PageItemEnd": 7,
          "PreviousExists": false,
          "NextExists": false,
          "Results": {
              "Dict": [
                  {
                      "OID": "9",
                      "DisplayValue": "HCM",
                      "Code": "9",
                      "Description": "HCM"
                  },
                  {
                      "OID": "10",
                      "DisplayValue": "hcm",
                      "Code": "10",
                      "Description": "hcm"
                  },
                  
              ]
          },
          "ColumnHeaders": [
              "Code",
              "Description"
          ],
          "ColumnWidths": [
              75,
              9999
          ],
          "Title": "HCM-Comments Templates"
      })
    )
      component?.ngOnInit();

      expect(templateParamsMock).toHaveBeenCalled()
      expect(component?.inSidebar).toBeTrue();
      expect(component?.showTemplateSelection).toBeTrue();
      expect(component?.templateOrigin).toBe(Dictionary.HCMCommentsTemplates531);
      expect(component?.filterTemplates).toBe(DictFilter.HCMCommentTemplate);
      // expect(component?.templateFunction).toEqual('test');

      expect(dictMock).toHaveBeenCalled();
    })
    it('should not fetch template dropdown if any condition not met', () => {
      component.id = 'test';
      const uiService = fixture.debugElement.injector.get(UIControlComponentService);
      const dictService = fixture.debugElement.injector.get(DictionaryService);
      const templateParamsMock = spyOn(
        uiService, 'getTemplateParams'
      ).and.returnValue(of({
        showTemplateSelection: false,
        templateOrigin : Dictionary.HCMCommentsTemplates531,
        templateFunction: 'test',
        filterTemplates: DictFilter.HCMCommentTemplate,
        id: 'test',
        inSidebar:true
      })
    );

      const dictMock = spyOn(dictService, 'getDictionary').and.callThrough();
      component?.ngOnInit();

      expect(templateParamsMock).toHaveBeenCalled();
      expect(dictMock).not.toHaveBeenCalled();
    })

  })
  it('should call OnPaste method', () => {
    component.onPaste();
    const maxMock = spyOn(component,'maximumCharacters').and.returnValue(32500);
    expect(maxMock).toHaveBeenCalled();
  });
});
