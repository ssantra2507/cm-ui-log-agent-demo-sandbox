import type { ChangeDetectorRef } from '@angular/core';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { UntypedFormControl, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { DictTerm } from 'projects/cm-midas-api';
import { FileAttachment } from 'src/cm-model/core';
import { AttachfileComponent } from '../modal/attachfile/attachfile.component';
import { hasValue, updateFormValidity, Utilities } from './utilities';

/** File function class will help by standardizing the code to bring up and set the files in the CM Application */
export class Filefunctions {
  /** Copy File Array
   * @param newList is the new form array
   * @param oldList is the formArray object to be patched.
   */
  private copyFileArray(newList: Array<DictTerm>, oldList: UntypedFormArray) {
    if (oldList.length === undefined) {
      for (let ii = 0; ii < newList.length; ii++) {
        oldList.controls.push(new UntypedFormControl({ File: newList[ii] }));
        oldList.controls[ii].setValue({ File: newList[ii] });
      }
    } else if (newList.length === oldList.length) {
      for (let ii = 0; ii < newList.length; ii++) {
        oldList.controls[ii].setValue({ File: newList[ii] });
      }
    } else if (newList.length < oldList.length) {
      oldList.controls.splice(newList.length, oldList.length - newList.length);
      for (let ii = 0; ii < newList.length; ii++) {
        oldList.controls[ii].setValue({ File: newList[ii] });
      }
    } else {
      // remains new > old
      for (let ii = oldList.length; ii < newList.length; ii++) {
        oldList.controls.push(new UntypedFormControl({ File: newList[ii] }));
      }
      for (let ii = 0; ii < newList.length; ii++) {
        oldList.controls[ii].setValue({ File: newList[ii] });
      }
    }

    // Update Value And Validity for the old list
    oldList?.updateValueAndValidity();
  }

  /** Handle click on paperclip-button (Attach File)
   * @param item FormControl - this needs to be the form control to evaluate for having a value.
   * @return the class name for the control (grey if no value is associated to item)
   */
  AttachClass(item: UntypedFormControl): string {
    let classname = 'text-mediumgrey';
    if (item) {
      if (hasValue(item)) {
        classname = 'text-black';
      }
    }
    return classname;
  }

  /** Handle click on paperclip-button (Attach File)
   * @param item is the object which the files are being attached to.  The File array must be called Files inside of this object.
   * @param modalRef is the modal reference being used to attach a file.
   * @param isViewOnly is set to true if the file upload is in view only mode
   * @param title is the form title so that the attachments form will say Attachments - title
   * @param modalService is the bsModalservice used to host the modalRef
   * @param fileControlToRefresh -optional Name of controls to update validity for (Files for attachments)
   * @param isInquiry -optional flag for inquiry mode
   * @param disableFields -optional flag to disable fields
   * @param index -optional index for document list files
   * @param changeDetectorRef -optional ChangeDetectorRef to trigger change detection after file operations
   */
  AttachFile(
    item: UntypedFormGroup,
    modalRef: BsModalRef,
    isViewOnly: boolean,
    title: string,
    modalService: BsModalService,
    fileControlToRefresh?: Array<string>,
    isInquiry?: boolean,
    disableFields?: boolean,
    index?: number,
    changeDetectorRef?: ChangeDetectorRef
  ) {
    if (item) {
      const currentFiles = new Array();
      const filesArray = item.get('Files') as UntypedFormArray;
      if (filesArray) {
        if (filesArray?.controls) {
          if (filesArray?.controls.length > 0) {
            let addFile = null;
            for (const control of filesArray.controls) {
              if (index !== undefined && filesArray.controls.length >= 1) {
                const controlValue = control?.value?.File;
                const fileOID = controlValue?.File?.OID || controlValue?.OID;
                if (fileOID > 0) {
                  addFile = {
                    Name: controlValue?.File?.Name || controlValue?.Name,
                    OID: fileOID,
                    Linked: true,
                  };
                  currentFiles.push(addFile);
                }
              } else if (control.value?.File?.OID > 0) {
                addFile = {
                  Name: control.value.File.Name,
                  OID: control.value.File.OID,
                  Linked: true,
                };
                currentFiles.push(addFile);
              }
            }
          }
          const modalOptions = Utilities.getModalOptions<AttachfileComponent>(
            { Files: currentFiles, isInquiry, disableFields, ViewOnly: isViewOnly, Title: 'Attachments - ' + title },
            'core-attachfile-modal'
          );
          modalRef = modalService.show(AttachfileComponent, modalOptions);

          let unsubscribed = false;
          const finishedSubscriber = modalService.onHidden
            .pipe(
              finalize(() => {
                if (!unsubscribed) {
                  unsubscribed = true;
                }
              })
            )
            .subscribe(() => {
              if (modalRef.content.Closed === true) {
                if (modalRef.content.SaveChanges) {
                  const tFiles = this.cleanFiles(modalRef.content.Files);
                  this.copyFileArray(tFiles, filesArray);
                }
                if (fileControlToRefresh) {
                  fileControlToRefresh.forEach((element) => {
                    item.get(element)?.updateValueAndValidity();
                  });
                  const items = item?.parent?.parent;
                  items?.updateValueAndValidity();
                  updateFormValidity(item?.parent);
                }
                // Mark component for change detection after file operations complete
                if (changeDetectorRef) {
                  changeDetectorRef.markForCheck();
                }
                if (!unsubscribed) {
                  unsubscribed = true;
                  finishedSubscriber.unsubscribe();
                }
              }
            });
        }
      }
    }
  }

  /** Count the number of files at the type-level
   * @param item is the item which contains the Files form array to be counted.
   * @return the number of files
   */

  /** countFiles */
  CountFiles(item: UntypedFormGroup, documentlistFile?: number): number {
    let count = 0;
    const filesArray = item.get('Files') as UntypedFormArray;
    if (filesArray) {
      if (filesArray.controls) {
        for (const control of filesArray.controls) {
          if (documentlistFile !== undefined && filesArray?.controls.length >= 1) {
            const fileOID = control.value?.File?.File?.OID || control.value?.File?.OID;
            if (fileOID > 0) {
              count++;
            }
          } else if (control.value?.File?.OID > 0) {
            count++;
          }
        }
      }
    }
    return count;
  }

  /** method changes the files back to dictionary data types
   * @param fileArray an array of type any which is the controls in the File array eq. FileArray.controls
   * @return an Array of Midas Dictionary entries representing the files from the fileArray variable in a Midas Dictionary format.
   */
  private cleanFiles(fileArray: Array<FileAttachment>): Array<DictTerm> {
    const retFiles: Array<DictTerm> = [];
    for (const file of fileArray) {
      const f = { OID: Number(file.OID), Name: file.Name, Code: '' };
      retFiles.push(f);
    }
    return retFiles;
  }
}
