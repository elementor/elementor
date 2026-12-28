import { registerElementRenderClassesResolver } from '@elementor/editor-canvas';

import { getEmptyStateClasses } from './get-empty-state-classes';

// A part's own setting changes render the part again, so the class follows its text without a refresh of its own.
export function initEmptyState() {
	registerElementRenderClassesResolver( getEmptyStateClasses );
}
