/* eslint-disable quote-props */
/**
 * Mock data for DataVision Navigator
 * Simulates API responses with realistic healthcare indicator structure
 */

import { DatavisionNode } from './datavision-navigator';

export interface DatavisionSection {
  SectionKey: string;
  SectionName: string;
  Nodes: DatavisionNode[];
}

export const DATAVISION_SECTIONS: DatavisionSection[] = [
  {
    SectionKey: 'CPL',
    SectionName: 'Clinical Product Lines',
    Nodes: [
      {
        Description: 'Allergy and Immunity',
        NodeKey: 'N01',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Behavioral Health',
        NodeKey: 'N02',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Cardiac',
        NodeKey: 'N03',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Digestive',
        NodeKey: 'N04',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Endocrine/Metabolic',
        NodeKey: 'N05',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
       {
        Description: 'ENT',
        NodeKey: 'N06',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Gynecology/Genitourinary',
        NodeKey: 'N07',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Infection',
        NodeKey: 'N08',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      }
    ]
  },
  {
    SectionKey: 'ASI',
    SectionName: 'Areas of Special Interest',
    Nodes: [
      {
        Description: 'AHRQ Patient Safety and Quality',
        NodeKey: 'A01',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Ambulatory',
        NodeKey: 'A02',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Data Quality',
        NodeKey: 'A03',
        Level: 'Top',
        HasChildren: false,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Outcome Probability Model (v1.0)',
        NodeKey: 'A04',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Midas Risk Model (v6.0)',
        NodeKey: 'A05',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'MS-DRG Coding Analysis',
        NodeKey: 'A06',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'National Quality Improvement Projects',
        NodeKey: 'A07',
        Level: 'Top',
        HasChildren: false,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Physician Profiles',
        NodeKey: 'A08',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      }
    ]
  },
  {
    SectionKey: 'SI',
    SectionName: 'Special Interest',
    Nodes: [
      {
        Description: 'AHRQ Patient Safety and Quality',
        NodeKey: 'A01',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Ambulatory',
        NodeKey: 'A02',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Data Quality',
        NodeKey: 'A03',
        Level: 'Top',
        HasChildren: false,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Outcome Probability Model (v1.0)',
        NodeKey: 'A04',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Midas Risk Model (v6.0)',
        NodeKey: 'A05',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'MS-DRG Coding Analysis',
        NodeKey: 'A06',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'National Quality Improvement Projects',
        NodeKey: 'A07',
        Level: 'Top',
        HasChildren: false,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      },
      {
        Description: 'Physician Profiles',
        NodeKey: 'A08',
        Level: 'Top',
        HasChildren: true,
        DocumentCode: null,
        DocumentName: null,
        Indicator: null
      }
    ]
  }
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const DATAVISION_CHILD_NODES: { [parentKey: string]: any[] } = {
  // Clinical Product Lines children
  'N01': [
    {
      Description: 'Clinical Outcome Profile',
      NodeKey: 'N01-C01',
      Level: 'Intermediate',
      HasChildren: true,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    },
    {
      Description: 'Allergy and Immunity Disorders - Per 1000 Inpatients',
      NodeKey: 'N01-C02',
      Level: 'Intermediate',
      HasChildren: true,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    },
    {
      Description: 'Allergy and Immunity Disorders - ALOS',
      NodeKey: 'N01-C03',
      Level: 'Intermediate',
      HasChildren: true,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    }
  ],
  'N01-C01': [
    {
      Description: 'Allergy and Immunity Disorders - Per 1000 Inpatients (numerator)',
      NodeKey: 'N01-C01-I01',
      Level: 'Indicator',
      HasChildren: false,
      DocumentCode: 'CDB',
      DocumentName: 'Clinical Database',
      Anchor: 'PNEU001',
      Indicator: {
        Code: '1264N',
        Name: 'Allergy and Immunity Disorders - Per 1000 Inpatients (numerator)',
        OID: 'IND-1264N'
      }
    },
    {
      Description: 'Allergy and Immunity Disorders - Per 1000 Inpatients (denominator)',
      NodeKey: 'N01-C01-I02',
      Level: 'Indicator',
      HasChildren: false,
      DocumentCode: 'CDB',
      DocumentName: 'Clinical Database',
      Anchor: 'PNEU001D',
      Indicator: {
        Code: '1264D',
        Name: 'Allergy and Immunity Disorders - Per 1000 Inpatients (denominator)',
        OID: 'IND-1264D'
      }
    }
  ],
  'N01-C02': [
    {
      Description: 'Allergy and Immunity Disorders - ALOS (numerator)',
      NodeKey: 'N01-C02-I01',
      Level: 'Indicator',
      HasChildren: false,
      DocumentCode: 'CDB',
      DocumentName: 'Clinical Database',
      Anchor: 'ALOS001',
      Indicator: {
        Code: '1265N',
        Name: 'Allergy and Immunity Disorders - ALOS (numerator)',
        OID: 'IND-1265N'
      }
    },
    {
      Description: 'Allergy and Immunity Disorders - ALOS (denominator)',
      NodeKey: 'N01-C02-I02',
      Level: 'Indicator',
      HasChildren: false,
      DocumentCode: 'CDB',
      DocumentName: 'Clinical Database',
      Anchor: 'ALOS001D',
      Indicator: {
        Code: '1265D',
        Name: 'Allergy and Immunity Disorders - ALOS (denominator)',
        OID: 'IND-1265D'
      }
    }
  ],
  'N02': [
    {
      Description: 'Behavioral Health - Depression',
      NodeKey: 'N02-C01',
      Level: 'Intermediate',
      HasChildren: true,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    },
    {
      Description: 'Behavioral Health - Anxiety',
      NodeKey: 'N02-C02',
      Level: 'Intermediate',
      HasChildren: false,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    }
  ],
  'N03': [
    {
      Description: 'Cardiac - Acute Coronary Syndrome',
      NodeKey: 'N03-C01',
      Level: 'Intermediate',
      HasChildren: true,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    },
    {
      Description: 'Cardiac - Heart Failure',
      NodeKey: 'N03-C02',
      Level: 'Intermediate',
      HasChildren: true,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    }
  ],
  'N03-C01': [
    {
      Description: 'AMI - Per 1000 ACA',
      NodeKey: 'N03-C01-I01',
      Level: 'Indicator',
      HasChildren: false,
      DocumentCode: 'CDB',
      DocumentName: 'Clinical Database',
      Anchor: 'AMI001',
      Indicator: {
        Code: 'AMI1000',
        Name: 'AMI - Per 1000 ACA',
        OID: 'IND-AMI1000'
      }
    },
    {
      Description: 'CME - Acute Myocardial Infarction',
      NodeKey: 'N03-C01-I02',
      Level: 'Indicator',
      HasChildren: false,
      DocumentCode: 'CDB',
      DocumentName: 'Clinical Database',
      Anchor: 'CME001',
      Indicator: {
        Code: 'CME001F',
        Name: 'CME - Acute Myocardial Infarction (Frequency)',
        OID: 'IND-CME001F'
      }
    },
    {
      Description: 'CME - Sepsis & Septic Shock',
      NodeKey: 'N03-C01-I03',
      Level: 'Indicator',
      HasChildren: false,
      DocumentCode: 'CDB',
      DocumentName: 'Clinical Database',
      Anchor: 'CME002',
      Indicator: {
        Code: 'CME002F',
        Name: 'CME - Sepsis & Septic Shock (Frequency)',
        OID: 'IND-CME002F'
      }
    }
  ],

  // Areas of Special Interest children
  'A01': [
    {
      Description: 'Patient Safety Indicators',
      NodeKey: 'A01-C01',
      Level: 'Intermediate',
      HasChildren: true,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    },
    {
      Description: 'Inpatient Quality Indicators',
      NodeKey: 'A01-C02',
      Level: 'Intermediate',
      HasChildren: true,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    }
  ],
  'A02': [
    {
      Description: 'Outpatient Visits',
      NodeKey: 'A02-C01',
      Level: 'Intermediate',
      HasChildren: false,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    },
    {
      Description: 'Emergency Department',
      NodeKey: 'A02-C02',
      Level: 'Intermediate',
      HasChildren: false,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    }
  ],
  'A04': [
    {
      Description: 'Mortality Probability',
      NodeKey: 'A04-C01',
      Level: 'Intermediate',
      HasChildren: false,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    }
  ],
  'A05': [
    {
      Description: 'Risk Adjusted Mortality',
      NodeKey: 'A05-C01',
      Level: 'Intermediate',
      HasChildren: false,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    }
  ],
  'A06': [
    {
      Description: 'DRG Migration Analysis',
      NodeKey: 'A06-C01',
      Level: 'Intermediate',
      HasChildren: false,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    }
  ],
  'A08': [
    {
      Description: 'Physician Scorecard',
      NodeKey: 'A08-C01',
      Level: 'Intermediate',
      HasChildren: false,
      DocumentCode: null,
      DocumentName: null,
      Indicator: null
    }
  ]
};
