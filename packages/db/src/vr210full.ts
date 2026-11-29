import { speakerModelSchema } from '@lap/core';
import fixture from '../fixtures/VR210FULL/vr210-full.json';
import onAxisCsv from '../fixtures/VR210FULL/source/vr210-onaxis-241pt-v2.csv?raw';
import { importOnAxisResponse } from './csv';

export const legacyVr210Id = 'c9970222-45ab-47f0-97e7-70c88fba690d';
export function vr210Full() {
  return speakerModelSchema.parse({
    ...fixture,
    sourceType: 'measured-point',
    onAxisResponse: importOnAxisResponse(onAxisCsv),
  });
}
