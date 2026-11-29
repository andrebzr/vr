import Dexie, { type Table } from 'dexie';
import { z } from 'zod';
import {
  arrayConfigSchema,
  layoutSchema,
  speakerModelSchema,
  venueSchema,
  type SpeakerModel,
} from '@lap/core';

export const projectSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string().trim().min(1),
    venue: venueSchema,
    array: arrayConfigSchema,
    model: speakerModelSchema,
    layout: layoutSchema.default({ mode: 'single' }),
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
  constructor(name = 'line-array-predictor') {
    super(name);
    this.version(1).stores({
      speakerModels: 'id,manufacturer,model',
      projects: 'id,name',
    });
  }
  async saveModel(input: unknown) {
    const model = speakerModelSchema.parse(input);
    return this.transaction('rw', this.speakerModels, async () => {
      const prior = await this.speakerModels.get(model.id);
      if (prior && prior.version !== model.version)
        throw new Error('O modelo foi alterado. Reabra antes de salvar.');
      const saved = {
        ...model,
        version: prior ? prior.version + 1 : model.version,
      };
      await this.speakerModels.put(saved);
      return saved;
    });
  }
  async saveProject(input: unknown) {
    const project = projectSchema.parse(input);
    await this.projects.put(project);
    return project;
  }
}
export const db = new Library();
