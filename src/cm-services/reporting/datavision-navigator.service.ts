import { Injectable ,inject} from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay, map } from 'rxjs/operators';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';
import { IndicatorProfileService } from 'projects/cm-midas-api';

/** Shape of a node as returned by the dVNavNodeGet endpoint before mapping. */
interface DatavisionRawNode {
  Description?: string;
  NodeKey?: string;
  Level?: 'Top' | 'Intermediate' | 'Indicator';
  HasChildren?: boolean;
  DocumentCode?: string;
  DocumentName?: string;
  Indicator?: {
    Code?: string;
    Name?: string;
    OID?: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class DatavisionNavigatorService {
  private readonly MOCK_DELAY_MIN = 300;
  private readonly MOCK_DELAY_MAX = 500;
  private readonly ERROR_RATE = 0.05;
  private indicatorProfileService = inject(IndicatorProfileService);
  private topLevelNodes: DatavisionNode[] = [
    {
      Description: 'Allergy and Immunity',
      DocumentCode: 'ALLERGY',
      DocumentName: 'Allergy_and_Immunity.pdf',
      NodeKey: 'N01',
      Level: 'Top',
      HasChildren: true,
      children: []
    },
    {
      Description: 'Behavioral Health',
      NodeKey: 'N02',
      Level: 'Top',
      HasChildren: true,
      children: []
    },
    {
      Description: 'Cardiac',
      NodeKey: 'N03',
      Level: 'Top',
      HasChildren: true,
      children: []
    },
    {
      Description: 'Digestive',
      NodeKey: 'N04',
      Level: 'Top',
      HasChildren: true,
      children: []
    },
    {
      Description: 'Endocrine/Metabolic',
      NodeKey: 'N05',
      Level: 'Top',
      HasChildren: true,
      children: []
    },
    {
      Description: 'ENT',
      NodeKey: 'N06',
      Level: 'Top',
      HasChildren: true,
      children: []
    },
    {
      Description: 'Gynecology/Genitourinary',
      NodeKey: 'N07',
      Level: 'Top',
      HasChildren: true,
      children: []
    },
    {
      Description: 'Infection',
      NodeKey: 'N08',
      Level: 'Top',
      HasChildren: true,
      children: []
    }
  ];

  private childNodesByParent: { [key: string]: DatavisionNode[] } = {
    N01: [
      {
        Description: 'Clinical Outcome Profile',
        NodeKey: 'N0101',
        Level: 'Intermediate',
        HasChildren: true,
        children: []
      },
      {
        Description: 'Allergy and Immunity Disorders - Per 1000 Inpatients',
        NodeKey: 'N0102',
        Level: 'Intermediate',
        HasChildren: true,
        children: []
      },
      {
        Description: 'Allergy and Immunity Disorders - ALOS',
        NodeKey: 'N0103',
        Level: 'Intermediate',
        HasChildren: true,
        children: []
      }
    ],
    N0101: [
      {
        Description: 'Allergy and Immunity Disorders - Per 1000 Inpatients (numerator)',
        Indicator: {
          Code: 'CDB:1264N',
          Name: 'CDB1264 - Allergy and Immunity Disorders - Per 1000 Inpatients (numerator)',
          OID: 171876
        },
        NodeKey: 'N0101010201',
        Level: 'Indicator',
        HasChildren: false
      },
      {
        Description: 'Allergy and Immunity Disorders - Per 1000 Inpatients (denominator)',
        Indicator: {
          Code: 'CDB:1264D',
          Name: 'CDB1264 - Allergy and Immunity Disorders - Per 1000 Inpatients (denominator)',
          OID: 171877
        },
        NodeKey: 'N0101010202',
        Level: 'Indicator',
        HasChildren: false
      }
    ],
    N0102: [
      {
        Description: 'Allergy and Immunity Disorders - ALOS (numerator)',
        Indicator: {
          Code: 'CDB:1264N',
          Name: 'CDB1264 - Allergy and Immunity Disorders - ALOS (numerator)',
          OID: 171878
        },
        NodeKey: 'N0101010201',
        Level: 'Indicator',
        HasChildren: false
      },
      {
        Description: 'Allergy and Immunity Disorders - ALOS (denominator)',
        Indicator: {
          Code: 'CDB:1264D',
          Name: 'CDB1264 - Allergy and Immunity Disorders - ALOS (denominator)',
          OID: 171879
        },
        NodeKey: 'N0101010202',
        Level: 'Indicator',
        HasChildren: false
      }
    ],
    N02: [
      {
        Description: 'Behavioral Health - Depression',
        NodeKey: 'N0201',
        Level: 'Intermediate',
        HasChildren: true,
        children: []
      },
      {
        Description: 'Behavioral Health - Anxiety',
        NodeKey: 'N0202',
        Level: 'Intermediate',
        HasChildren: false,
        children: []
      }
    ],
    N03: [
      {
        Description: 'Cardiac - Acute Coronary Syndrome',
        NodeKey: 'N0301',
        Level: 'Intermediate',
        HasChildren: true,
        children: []
      },
      {
        Description: 'Cardiac - Heart Failure',
        NodeKey: 'N0302',
        Level: 'Intermediate',
        HasChildren: true,
        children: []
      }
    ]
};

  constructor() {}

  /**
   * Get top-level nodes using real API
   * Calls dVNavNodeGet with ParentKey 'N' to get root level nodes
   */
  getTopLevelNodes(): Observable<DatavisionNode[]> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return of(JSON.parse(JSON.stringify(this.topLevelNodes)) as DatavisionNode[]).pipe(
      delay(this.getRandomDelay()),
      map((nodes: DatavisionNode[]) => {
        if (this.shouldTriggerError()) {
          throw new Error('Failed to load top level nodes');
        }
        return nodes;
      })
    );


    // // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    // return this.indicatorProfileService.dVNavNodeGet('N').pipe(
    //   map((response) => {
    //     return this.mapApiResponseToNodes(response);
    //   })
    // );




  }

  /**
   * Get child nodes for a parent using real API
   * Calls dVNavNodeGet with ParentKey parameter
   */
  getChildNodes(parentKey: string): Observable<DatavisionNode[]> {
const children = this.childNodesByParent[parentKey] || [];
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return of(JSON.parse(JSON.stringify(children)) as DatavisionNode[]).pipe(
delay(this.getRandomDelay()),
      map((nodes: DatavisionNode[]) => {
if (this.shouldTriggerError()) {
          throw new Error(`Failed to load children for parent ${parentKey}`);
        }
        return nodes;
      })
    );


    // // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    // return this.indicatorProfileService.dVNavNodeGet(parentKey).pipe(
    //   map((response) => {
    //     return this.mapApiResponseToNodes(response);
    //   })
    // );



  }

  private getRandomDelay(): number {
      return Math.random() * (this.MOCK_DELAY_MAX - this.MOCK_DELAY_MIN) + this.MOCK_DELAY_MIN;
  }

private shouldTriggerError(): boolean {
    return Math.random() < this.ERROR_RATE;
}
  /**
   * Map API response to DatavisionNode array
   * Handles the structure returned by dVNavNodeGet endpoint
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private mapApiResponseToNodes(response: any): DatavisionNode[] {
    if (!response || !response.Nodes || !Array.isArray(response.Nodes)) {
      return [];
    }

    const nodes = response.Nodes as DatavisionRawNode[];
    return nodes.map((node: DatavisionRawNode): DatavisionNode => ({
      Description: node.Description || '',
      NodeKey: node.NodeKey || '',
      Level: node.Level || 'Indicator',
      HasChildren: node.HasChildren || false,
      DocumentCode: node.DocumentCode,
      DocumentName: node.DocumentName,
      Indicator: node.Indicator ? {
        Code: node.Indicator.Code || '',
        Name: node.Indicator.Name || '',
        OID: node.Indicator.OID || 0
      } : undefined,
      children: []
    }));
  }

  // COMMENTED OUT MOCK METHODS - Now using real API
  // private getRandomDelay(): number {...}
  // private shouldTriggerError(): boolean {...}
}

