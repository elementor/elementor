import { isStructureIndicationsEnabled } from './feature';
import { collectFilterAncestors, collectMatchingElements } from './filter-tree';
import { runWithLayerMatchCache } from './layer-data';
import { getStructureFilters, isStructureFiltering } from './state';

let syncScheduled = false;

export const scheduleStructureIndicationsSync = () => {
	if ( ! isStructureIndicationsEnabled() ) {
		return;
	}

	if ( syncScheduled ) {
		return;
	}

	syncScheduled = true;

	requestAnimationFrame( () => {
		syncScheduled = false;
		syncStructureIndications();
	} );
};

export const syncStructureIndications = () => {
	if ( ! isStructureIndicationsEnabled() ) {
		return;
	}

	const layout = elementor.navigator?.getLayout?.();

	if ( ! layout?.elements?.currentView ) {
		return;
	}

	const rootView = layout.elements.currentView;
	const rootModel = rootView.model;
	const filters = getStructureFilters();
	const isFiltering = isStructureFiltering();
	const { ancestors, matches } = runWithLayerMatchCache( () => {
		const filteredMatches = isFiltering ? collectMatchingElements( rootModel, filters ) : new Set();
		const filteredAncestors = isFiltering
			? collectFilterAncestors( rootModel, filteredMatches )
			: new Set();

		return { ancestors: filteredAncestors, matches: filteredMatches };
	} );

	rootView.recursiveChildInvoke( 'applyStructureIndicationFilter', {
		ancestors,
		isFiltering,
		matches,
	} );

	rootView.recursiveChildInvoke( 'renderStructureIndications' );

	const navigatorEl = document.getElementById( 'elementor-navigator' );

	if ( navigatorEl ) {
		navigatorEl.classList.toggle( 'elementor-navigator--structure-filter-active', isFiltering );
	}

	window.dispatchEvent(
		new CustomEvent( 'elementor/navigator/structure-indications/synced', {
			detail: {
				ancestors,
				isFiltering,
				matchCount: matches.size,
				matches,
			},
		} ),
	);
};

export const bindStructureIndicationsRefreshEvents = () => {
	const events = [
		'elementor/element/update_interactions',
		'elementor/editor-v2/editor-elements/style',
	];

	events.forEach( ( eventName ) => {
		window.addEventListener( eventName, scheduleStructureIndicationsSync );
	} );

	elementor.on( 'document:loaded', scheduleStructureIndicationsSync );
	elementor.on( 'document:unloaded', scheduleStructureIndicationsSync );
};
