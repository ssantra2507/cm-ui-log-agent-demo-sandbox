import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';
import { IndicatorProfileService } from 'projects/cm-midas-api';
import { DatavisionSection } from 'src/cm-model/datavision-mock-data';

/** Shape of a node as returned by the dVNavNodeGet endpoint before mapping. */
interface DatavisionRawNode {
  Description?: string;
  NodeKey?: string;
  Level?: string;
  HasChildren?: boolean;
  DocumentCode?: string;
  DocumentName?: string;
  Anchor?: string;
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
  private indicatorProfileService = inject(IndicatorProfileService);

  /**
   * Get all sections with their top-level nodes
   * Calls dVNavNodeGet API with parentKey='N' to get top-level Clinical Product Lines
   */
  getSections(): Observable<DatavisionSection[]> {
    // Call real API with 'N' as parent key for top-level nodes
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return (this.indicatorProfileService.dVNavNodeGet('N') as Observable<Record<string, unknown>>).pipe(
      map((response) => {
        return this.mapApiResponseToSections(response);
      }),
      catchError(() => of([]))
    );
  }

  constructor() {}

  /**
   * Get child nodes for a parent using dVNavNodeGet API
   */
  getChildNodes(parentKey: string): Observable<DatavisionNode[]> {
    // Call real API with parentKey
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return (this.indicatorProfileService.dVNavNodeGet(parentKey) as Observable<Record<string, unknown>>).pipe(
      map((response) => {
        return this.mapApiResponseToNodes(response);
      }),
      catchError(() => of([]))
    );
  }

  /**
   * Search for indicator by code in tree using dVNavNodeFind API
   * Payload: <DVNavNodeFind><CurrentKey>parentKey</CurrentKey><SearchString>searchTerm</SearchString></DVNavNodeFind>
   */
  findNodeByIndicatorCode(parentKey: string, searchTerm: string): Observable<string> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.indicatorProfileService.dVNavNodeFind(parentKey, searchTerm) as Observable<string>;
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
    return nodes.map((node: DatavisionRawNode): DatavisionNode => {
      return {
        Description: node.Description || '',
        NodeKey: node.NodeKey || '',
        Level: (node.Level as 'Top' | 'Intermediate' | 'Indicator' | 'T' | 'C' | 'E' | 'P' | 'R' | 'I' | 'U' | 'D') || 'Indicator',
        HasChildren: node.HasChildren || false,
        DocumentCode: node.DocumentCode,
        DocumentName: node.DocumentName,
        Anchor: node.Anchor,
        // Only include Indicator if the API returned a Code. OID can legitimately be 0
        // for system-defined measures (e.g. "CMEI:080302"), so OID must not gate this.
        // Container nodes (Profile, ExtendedTopic) have no Indicator object at all.
        Indicator: node.Indicator?.Code ? {
          Code: node.Indicator.Code,
          Name: node.Indicator.Name || '',
          OID: node.Indicator.OID ?? 0
        } : undefined,
        children: []
      };
    });
  }

  /**
   * Map API response to DatavisionSection array
   * Groups top-level nodes from dVNavNodeGet('N') into sections
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private mapApiResponseToSections(response: any): DatavisionSection[] {
    const nodes = this.mapApiResponseToNodes(response);
    if (!nodes || nodes.length === 0) {
      return [];
    }

    // Group nodes into sections by their document code prefix
    const sectionMap = new Map<string, DatavisionNode[]>();

    for (const node of nodes) {
      // Use document code or first part of description as section key
      const sectionKey = node.DocumentCode || this.extractSectionKey(node.Description);

      if (!sectionMap.has(sectionKey)) {
        sectionMap.set(sectionKey, []);
      }
      sectionMap.get(sectionKey)?.push(node);
    }

    // Convert to sections
    const sections: DatavisionSection[] = [];
    sectionMap.forEach((sectionNodes, key) => {
      sections.push({
        SectionKey: key,
        SectionName: sectionNodes[0].Description || key,
        Nodes: sectionNodes
      });
    });

    return sections;
  }

  /**
   * Extract section key from description
   */
  private extractSectionKey(description: string): string {
    // Use first word or first part before space as key
    return description?.split(' ')[0] || 'Other';
  }
}

