import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay, map } from 'rxjs/operators';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';
import { IndicatorProfileService } from 'projects/cm-midas-api';
import { DATAVISION_SECTIONS, DATAVISION_CHILD_NODES, DatavisionSection } from 'src/cm-model/datavision-mock-data';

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

  /**
   * Get all sections with their top-level nodes
   * Returns sections like "Clinical Product Lines", "Areas of Special Interest"
   */
  getSections(): Observable<DatavisionSection[]> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return of(JSON.parse(JSON.stringify(DATAVISION_SECTIONS)) as DatavisionSection[]).pipe(
      delay(this.getRandomDelay()),
      map((sections: DatavisionSection[]) => {
        if (this.shouldTriggerError()) {
          throw new Error('Failed to load sections');
        }
        return sections;
      })
    );
  }

  constructor() {}

  /**
   * Get child nodes for a parent using mock data
   * In production, this would call dVNavNodeGet with ParentKey parameter
   */
  getChildNodes(parentKey: string): Observable<DatavisionNode[]> {
    const children = DATAVISION_CHILD_NODES[parentKey] || [];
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

    // Uncomment below to use real API:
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

