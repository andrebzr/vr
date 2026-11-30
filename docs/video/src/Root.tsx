import { Composition } from 'remotion';
import { Apresentacao, DURATION } from './Apresentacao';

export const Root = () => (
  <Composition
    id="Apresentacao"
    component={Apresentacao}
    durationInFrames={DURATION}
    fps={30}
    width={1920}
    height={1080}
  />
);
