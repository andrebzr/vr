import type { BandData } from '@lap/core';

export type BandDraft = {
  frequency: string;
  response: string;
  phase: string;
  polar: string;
  horizontalPolar?: BandData['horizontalPolar'];
};

export type ModelDraft = {
  id: string;
  version: number;
  manufacturer: string;
  model: string;
  notes: string;
  fields: Record<string, string>;
  splay: string;
  weight: string;
  load: string;
  pickup: string;
  tiltMin: string;
  tiltMax: string;
  bands: BandDraft[];
};
