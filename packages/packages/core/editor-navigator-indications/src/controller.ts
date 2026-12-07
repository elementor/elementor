import { ELEMENT_STYLE_CHANGE_EVENT } from '@elementor/editor-elements';
import { stylesRepository } from '@elementor/editor-styles-repository';
import { __privateListenTo as listenTo, commandEndEvent, windowEvent } from '@elementor/editor-v1-adapters';

import { matchesStructureFilters } from './badges';
import { collectStructureFilter } from './data/filter-tree';
import { invalidateLayerDataCache } from './data/layer-data';
import { type NavigatorLayout } from './legacy/types';
import { setFilterResult } from './store/filter-result';
import { subscribeToIndicationVisibility } from './store/indication-visibility';
import { getStructureFilters, isFiltering, subscribeToStructureFilters } from './store/structure-filters';

const ELEMENTS_CHANGED_COMMANDS = [
	'document/elements/create',
	'document/elements/delete',
	'document/elements/duplicate',
	'document/elements/import',
	'document/elements/move',
	'document/elements/paste',
	'document/elements/settings',
	'document/history/undo',
	'document/history/redo',
];

export function syncStructure( layout: NavigatorLayout ) {
	const filters = getStructureFilters();
	const isActive = isFiltering( filters );
	const root = layout.getRootModel();
	const { matchIds, contextIds } =
		isActive && root
			? collectStructureFilter( root, ( model ) => matchesStructureFilters( model, filters ) )
			: { matchIds: new Set< string >(), contextIds: new Set< string >() };

	layout.applyStructureFilter( { isActive, matchIds, contextIds } );
	layout.refreshElementBadges();
	setFilterResult( { isActive, matchCount: matchIds.size } );
}

// Keeps one Structure panel layout in sync: badges and filter. Returns the cleanup for when the layout is destroyed.
export function connectStructure( layout: NavigatorLayout ) {
	let frameId: number | null = null;

	const scheduleSync = () => {
		if ( null !== frameId ) {
			return;
		}

		frameId = window.requestAnimationFrame( () => {
			frameId = null;
			syncStructure( layout );
		} );
	};

	const onDataChange = () => {
		invalidateLayerDataCache();
		scheduleSync();
	};

	const cleanups = [
		listenTo(
			[
				windowEvent( 'elementor/element/update_interactions' ),
				windowEvent( ELEMENT_STYLE_CHANGE_EVENT ),
				...ELEMENTS_CHANGED_COMMANDS.map( ( command ) => commandEndEvent( command ) ),
			],
			onDataChange
		),
		stylesRepository.subscribe( onDataChange ),
		subscribeToStructureFilters( scheduleSync ),
		subscribeToIndicationVisibility( scheduleSync ),
		layout.onRowsChange( scheduleSync ),
	];

	invalidateLayerDataCache();
	syncStructure( layout );

	return () => {
		if ( null !== frameId ) {
			window.cancelAnimationFrame( frameId );
		}

		cleanups.forEach( ( cleanup ) => cleanup() );
	};
}
