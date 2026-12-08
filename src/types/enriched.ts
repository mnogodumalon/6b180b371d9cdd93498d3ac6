import type { ProbestundenBuchen, Probestundenzeiten } from './app';

export type EnrichedProbestundenzeiten = Probestundenzeiten & {
  lehrkraftName: string;
};

export type EnrichedProbestundenBuchen = ProbestundenBuchen & {
  lehrkraftName: string;
};
