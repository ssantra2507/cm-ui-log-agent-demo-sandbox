import { Injectable } from '@angular/core';
import { CoreService } from 'projects/cm-midas-api';

/** injectable allows the service to be injected */
@Injectable({
  providedIn: 'root',
})

/** file service class declaration used for managing file uploads and downloads */
export class FileService {
  /** Risk Event Service constructor
   * @param apiCoreService is the API Core Service
   */
  constructor(private apiCoreService: CoreService) {}

  /** Upload file
   * @param event is the file-selection event
   * @param index is the sequence number of the image to upload
   * @returns Change result
   */
  public fileChange(event, index: number) {
    const fileList: FileList = event.target.files;
    if (fileList.length > 0) {
      const file: File = fileList[index];

      return this.apiCoreService.uploadFileForm(file, file.name);
    }
  }

  /** Delete Uploaded File
   * @param fileOID File ID
   * @returns Delete result
   */
  public deleteUploadedFile(fileOID: number) {
    return this.apiCoreService.deleteUploadedFile(fileOID);
  }
  /**
   * Open the File for View in Browser
   * @param fileOID
   * @returns File
   */
  public openFile(fileOID: number, fileExtn: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiCoreService.previewFile(fileOID, fileExtn);
  }

  /**
   * Download file
   * @param fileOID file id
   * @returns File
   */
  public downloadFile(fileOID: number) {
    return this.apiCoreService.downloadFile(fileOID);
  }
}
