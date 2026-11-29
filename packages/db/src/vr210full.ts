import { speakerModelSchema } from '@lap/core';
import fixture from '../fixtures/VR210FULL/vr210-full.json';
import onAxisCsv from '../fixtures/VR210FULL/source/vr210-onaxis-241pt-v2.csv?raw';
import directivity from '../fixtures/VR210FULL/vr210-directivity-v.json';
import { importOnAxisResponse } from './csv';

export const legacyVr210Id = 'c9970222-45ab-47f0-97e7-70c88fba690d';
export function vr210Full() {
  return speakerModelSchema.parse({
    ...fixture,
    // v5: vertical directivity at 1° and 241 bands (level only) from VR210FULL_v2.gll.
    // Built by packages/db/scripts/vr210-directivity.mjs; phase left out until its decoding is verified.
    version: 5,
    sourceType: 'measured-point',
    onAxisResponse: importOnAxisResponse(onAxisCsv),
    directivity,
  });
}
