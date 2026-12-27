export { init } from './init';
export { collectScreenLabels, type ScreenLabel, type ScreenLabelEntry, type ScreenRegionId } from './screen-labels';
export { findSectionHiding, resolveTarget, type ResolvedTarget } from './resolve-target';
export { revealTarget } from './reveal-target';
export { normalizeTourRequest, type TourRequest, type TourStepInput, type NormalizedStep } from './normalize-tour';
export { GUIDED_TOURS_MCP_NAMESPACE } from './mcp';
export type { GuidedToursRunner, SavedTour, TourSpec } from './types';
