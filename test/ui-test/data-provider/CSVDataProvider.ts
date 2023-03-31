// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

let csvToJson = require('convert-csv-to-json');

const filePath: string = './test-data/';
class CSVDataProvider {
    
    constructor() {
        
    }

    // Pass test data file name and Test case id (TCID) to get the record as JSON object.
    getJsonObjectFromCSV(dataFileName: string, TCID: string) {
        let fileName: string = dataFileName;
        let testCaseId: string = TCID;
        let jsonObjectArray = csvToJson.fieldDelimiter(',').getJsonFromCsv(filePath + fileName);
        let jsonObject;
        for(let i = 0; i<jsonObjectArray.length; i++ ) {
            if(jsonObjectArray[i]['TCID'] == testCaseId) {
                jsonObject = jsonObjectArray[i];
            }
        }
        return jsonObject;
    }

    getJsonObjectArrayFromCSV(dataFileName: string, TCID: string) {
        let fileName: string = dataFileName;
        let testCaseId: string = TCID;
        let jsonObjectArray = csvToJson.fieldDelimiter(',').getJsonFromCsv(filePath + fileName);
        let resultantJsonObjectArray: typeof jsonObjectArray = [];
        let resultantIndex = 0;
        for(let i = 0; i<jsonObjectArray.length; i++ ) {
            if(jsonObjectArray[i]['TCID'] == testCaseId) {
                resultantJsonObjectArray[resultantIndex] = jsonObjectArray[i];
                resultantIndex++;
            }
        }
        return resultantJsonObjectArray;
    }
}

export const csvDataProvider = new CSVDataProvider();