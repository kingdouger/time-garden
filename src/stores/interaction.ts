import { create } from 'zustand';
import type { PlantType } from '@/stores/garden';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
export type PlantingPhase = 'idle' | 'seedSelected' | 'plotHovered' | 'planting';

export type CharAnim = 'idle' | 'walk' | 'plant';

export interface SelectedSeed {
  id: string;
  plantType: PlantType;
  name: string;
  icon: string;
}

interface InteractionState {
  phase: PlantingPhase;
  selectedSeed: SelectedSeed | null;
  hoveredPlotId: number | null;
  charAnim: CharAnim;
  charTarget: { x: number; y: number } | null;

  /* actions */
  selectSeed: (seed: SelectedSeed) => void;
  setHoveredPlot: (plotId: number | null) => void;
  startPlanting: (target: { x: number; y: number }) => void;
  finishPlanting: () => void;
  cancel: () => void;
  setCharAnim: (anim: CharAnim) => void;
}

/* ------------------------------------------------------------------ */
/*  Store                                                              */
/* ------------------------------------------------------------------ */
export const useInteractionStore = create<InteractionState>()((set) => ({
  phase: 'idle',
  selectedSeed: null,
  hoveredPlotId: null,
  charAnim: 'idle',
  charTarget: null,

  selectSeed: (seed) =>
    set({ phase: 'seedSelected', selectedSeed: seed, hoveredPlotId: null }),

  setHoveredPlot: (plotId) =>
    set((s) => ({
      hoveredPlotId: plotId,
      phase: plotId != null ? 'plotHovered' : s.phase === 'plotHovered' ? 'seedSelected' : s.phase,
    })),

  startPlanting: (target) =>
    set({ phase: 'planting', charAnim: 'walk', charTarget: target }),

  finishPlanting: () =>
    set({
      phase: 'idle',
      selectedSeed: null,
      hoveredPlotId: null,
      charAnim: 'idle',
      charTarget: null,
    }),

  cancel: () =>
    set({
      phase: 'idle',
      selectedSeed: null,
      hoveredPlotId: null,
      charAnim: 'idle',
      charTarget: null,
    }),

  setCharAnim: (anim) => set({ charAnim: anim }),
}));
