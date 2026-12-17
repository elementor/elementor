import { ELEMENTS_PANEL_SELECTION, getElementsPanelSelection } from '@elementor/editor-elements-panel';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';

export const LEGACY_WIDGETS_PANEL_ROUTE = 'panel/elements/categories';
export const ATOMIC_PANEL_ROUTE = 'panel/v2';
const ELEMENTS_PANEL_ROUTE_PREFIX = 'panel/elements/';

function getCurrentPanelRoute(): string {
	return window.$e?.routes?.getCurrent?.()?.panel ?? '';
}

export function isLegacyWidgetsPanelActive(): boolean {
	const panelRoute = getCurrentPanelRoute();

	return panelRoute === LEGACY_WIDGETS_PANEL_ROUTE || panelRoute.startsWith( `${ LEGACY_WIDGETS_PANEL_ROUTE }/` );
}

export function isAtomicElementsWidgetsPanelActive(): boolean {
	if ( ! isEditorExperienceEnabled() ) {
		return false;
	}

	if ( getElementsPanelSelection() !== ELEMENTS_PANEL_SELECTION.ATOMIC ) {
		return false;
	}

	return getCurrentPanelRoute() === ATOMIC_PANEL_ROUTE;
}

export function isWidgetsPanelActive(): boolean {
	return isAtomicElementsWidgetsPanelActive() || isLegacyWidgetsPanelActive();
}

export const ELEMENTS_PANEL_ROUTE_EVENTS_PREFIX = ELEMENTS_PANEL_ROUTE_PREFIX;
