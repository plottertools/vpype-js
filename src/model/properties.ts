/** Port of vpype's _MetadataMixin: property storage shared by LineCollection and Document. */

import { coerceSystemField } from "../metadata";

export type Metadata = Map<string, unknown>;

export class PropertyContainer {
  protected _metadata: Metadata;

  constructor(metadata?: Metadata | Record<string, unknown>) {
    if (metadata instanceof Map) this._metadata = new Map(metadata);
    else if (metadata) this._metadata = new Map(Object.entries(metadata));
    else this._metadata = new Map();
  }

  get metadata(): Metadata {
    return this._metadata;
  }

  set metadata(metadata: Metadata) {
    this._metadata = metadata;
  }

  propertyExists(prop: string): boolean {
    return this._metadata.has(prop);
  }

  property(prop: string): unknown {
    return this._metadata.has(prop) ? this._metadata.get(prop) : null;
  }

  /**
   * Set a metadata property. System properties (vp_*) are coerced to their
   * expected type. A null/undefined value removes the property.
   */
  setProperty(prop: string, value: unknown): void {
    if (value === null || value === undefined) {
      this._metadata.delete(prop);
    } else {
      this._metadata.set(prop, coerceSystemField(prop, value));
    }
  }

  clearMetadata(): void {
    this._metadata = new Map();
  }
}
