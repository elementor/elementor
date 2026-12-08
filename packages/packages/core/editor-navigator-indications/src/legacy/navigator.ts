import { getLegacyWindow, type NavigatorIndicator } from './types';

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
