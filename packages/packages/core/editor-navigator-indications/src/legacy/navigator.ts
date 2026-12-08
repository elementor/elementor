import { getWidgetsCache } from '@elementor/editor-elements';
import { applyLegacyFilters } from '@elementor/editor-v1-adapters';

import { getLegacyWindow, type LegacyModel, type NavigatorIndicator } from './types';

const getNavigator = () => getLegacyWindow().elementor?.navigator;

export function registerNavigatorIndicator( name: string, indicator: NavigatorIndicator ) {
	const navigator = getNavigator();

	if ( navigator?.indicators ) {
		navigator.indicators[ name ] = indicator;
	}
}

export function isNavigatorOpen() {
	return !! getNavigator()?.isOpen?.();
}

// Re-renders the indicators of these elements in the Structure panel; all elements when omitted.
export function refreshNavigatorIndicators( elementIds: string[] | null = null ) {
	getNavigator()?.getLayout?.()?.refreshIndicators( elementIds );
}

export function getNavigatorLayout() {
	return getNavigator()?.getLayout?.() ?? null;
}

// The document the Structure panel shows. Read from V1, which knows a new document before the V2 documents store does.
export function getCurrentDocumentId() {
	return getLegacyWindow().elementor?.documents?.getCurrentId?.() ?? null;
}

// Whether the Structure panel lists the element's children (see `shouldShowChildrenInStructure` in the navigator element).
export function shouldShowChildren( model: LegacyModel ) {
	const elType = model.get( 'elType' ) as string;

	if ( getWidgetsCache()?.[ elType ]?.meta?.is_pro_promotion ) {
		return false;
	}

	return applyLegacyFilters( 'navigator/element/show-children', true, model );
}
