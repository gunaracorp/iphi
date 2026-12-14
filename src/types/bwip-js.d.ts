/**
 * Deklarasi tipe bwip-js (paket tidak menyertakan definisi TS untuk subpath ini).
 */
declare module "bwip-js" {
  interface BwipOptions {
    bcid: string;
    text: string;
    height?: number | string;
    width?: number | string;
    includetext?: boolean;
    barcolor?: string;
    backgroundcolor?: string;
    scale?: number;
    [key: string]: unknown;
  }
  export function toBuffer(options: BwipOptions): Promise<Uint8Array>;
  export function toSVG(options: BwipOptions): Promise<{ svg: string }>;
}
