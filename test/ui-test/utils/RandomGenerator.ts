// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

export class RandomGenerator {

  constructor() {
      
    }

  generateRandomNumber(lowerLimit: number = 1, upperLimit: number = 9999) {
        return Math.floor(Math.random() * (upperLimit - lowerLimit + 1)) + lowerLimit;
    }

    generateRandomAlphaNumericString(length = 4) {
      var result           = '';
      var characters       = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      var charactersLength = characters.length;
      for ( var i = 0; i < length; i++ ) {
          result += characters.charAt(Math.floor(Math.random() * charactersLength));
      }
      return result;
  }

}

export const randomGenerator = new RandomGenerator();