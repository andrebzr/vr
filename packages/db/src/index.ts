import Dexie, { type Table, type Transaction } from 'dexie';
import { z } from 'zod';
import { legacyVr210Id, vr210Full } from './vr210full';
import type { ModelDraft } from './modelDraft';
export type { ModelDraft, BandDraft } from './modelDraft';
import {
  arrayConfigSchema,
  calculationSchema,
  layoutSchema,
  speakerModelSchema,
  venueSchema,
  type SpeakerModel,
} from '@lap/core';

export const projectSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string().trim().min(1),
    location: z.string().optional(),
    date: z.string().date().optional(),
    lastUsedAt: z.number().nonnegative().optional(),
    venue: venueSchema,
    array: arrayConfigSchema,
    model: speakerModelSchema,
    layout: layoutSchema.default({ mode: 'single' }),
    calculation: calculationSchema.default({}),
  })
  .refine(
    (p) =>
      p.model.id === p.array.modelId &&
      p.array.splayDeg.every((v) => p.model.allowedSplayDeg.includes(v)) &&
      p.array.boxCount <= p.model.maxBoxesPerArray,
    'Configuração incompatível com o modelo.',
  );
export type Project = z.infer<typeof projectSchema>;
export class Library extends Dexie {
  speakerModels!: Table<SpeakerModel, string>;
  projects!: Table<Project, string>;
  modelDrafts!: Table<ModelDraft, string>;
  constructor(name = 'line-array-predictor') {
    super(name);
    this.version(1).stores({
      speakerModels: 'id,manufacturer,model',
      projects: 'id,name',
    });
    this.version(2).stores({ modelDrafts: 'id' });
    const seedVr210 = async (tx: Transaction) => {
      const model = vr210Full();
      const models = tx.table<SpeakerModel, string>('speakerModels');
      const current = await models.get(model.id);
      if (!current || current.version < model.version) await models.put(model);
      // A user edit bumps the version (prior + 1), so an edited v4 may already be at 5 without
      // the factory directivity: add it and keep the user's other edits.
      else if (model.directivity && (!current.directivity || (model.directivity.phaseDeg && !current.directivity.phaseDeg)))
        await models.put({ ...current, directivity: model.directivity, version: current.version + 1 });
      await models.delete(legacyVr210Id);
      // Projects keep their embedded model/version so old calculations remain reproducible.
    };
    this.version(3).stores({}).upgrade(seedVr210);
    // v4 of the VR210FULL (VR210FULL_v2.gll): sensitivity +7.78 dB and max input voltage.
    this.version(4).stores({}).upgrade(seedVr210);
    // v5 of the VR210FULL: complex vertical directivity at 1° with phase.
    this.version(5).stores({}).upgrade(seedVr210);
    // v6 of the VR210FULL: total phase (with delay) in the directivity.
    this.version(6).stores({}).upgrade(seedVr210);
    this.on('populate', tx => tx.table('speakerModels').add(vr210Full()));
  }
  async saveModel(input: unknown) {
    const model = speakerModelSchema.parse(input);
    return this.transaction(
      'rw',
      this.speakerModels,
      this.modelDrafts,
      async () => {
        const prior = await this.speakerModels.get(model.id);
        if (prior && prior.version !== model.version)
          throw new Error('O modelo foi alterado. Reabra antes de salvar.');
        const saved = {
          ...model,
          version: prior ? prior.version + 1 : model.version,
        };
        await this.speakerModels.put(saved);
        await this.modelDrafts.delete(saved.id);
        return saved;
      },
    );
  }
  async saveProject(input: unknown) {
    const project = { ...projectSchema.parse(input), lastUsedAt: Date.now() };
    await this.projects.put(project);
    return project;
  }
}
export const db = new Library();
