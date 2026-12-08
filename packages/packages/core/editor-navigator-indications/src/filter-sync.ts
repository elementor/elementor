import { __privateListenTo as listenTo, commandEndEvent, routeOpenEvent } from '@elementor/editor-v1-adapters';

import { subscribeToStructureChanges } from './changes';
import { collectStructureFilter } from './data/filter-tree';
import { hasCustomCss, hasInteractions } from './indicators';
import { isNavigatorOpen } from './legacy/navigator';
import { type LegacyCollection, type LegacyModel, type NavigatorLayout } from './legacy/types';
import { setFilterResult } from './store/filter-result';
import {
	getStructureFilters,
	isFiltering,
	refreshStructureFilters,
	type StructureFilters,
	subscribeToStructureFilters,
} from './store/structure-filters';

const TREE_COMMANDS = [
	'document/elements/create',
	'document/elements/delete',
	'document/elements/duplicate',
	// Clear page: resets the collection without running a delete.
	'document/elements/empty',
	'document/elements/import',
	'document/elements/move',
	'document/elements/paste',
];

const isEmpty = ( root: LegacyModel | null ) =>
	! ( root?.get( 'elements' ) as LegacyCollection | undefined )?.models?.length;

const matches = ( model: LegacyModel, filters: StructureFilters ) =>
	( filters.interactions && hasInteractions( model ) ) || ( filters.css && hasCustomCss( model ) );

// Keeps the filter of one Structure panel layout up to date, at most once per frame. Nothing runs while no filter is
// on, or while the Structure panel is closed; it catches up when it opens. Returns the cleanup.
export function connectStructureFilter( layout: NavigatorLayout ) {
	let wasActive = false;
	let frameId: number | null = null;
	let isStale = false;

	const sync = () => {
		const filters = getStructureFilters();
		const isActive = isFiltering( filters );
		const root = layout.getRootModel();
		const isPageEmpty = isEmpty( root );

		if ( ! isActive && ! wasActive ) {
			setFilterResult( { isActive: false, matchCount: 0, isPageEmpty } );

			return;
		}

		const { matchIds, contextIds } =
			isActive && root
				? collectStructureFilter( root, ( model ) => matches( model, filters ) )
				: { matchIds: new Set< string >(), contextIds: new Set< string >() };

		layout.applyStructureFilter( { isActive, matchIds, contextIds } );
		setFilterResult( { isActive, matchCount: matchIds.size, isPageEmpty } );
		wasActive = isActive;
	};

	const scheduleSync = () => {
		if ( ! isNavigatorOpen() ) {
			isStale = true;

			return;
		}

		if ( null === frameId ) {
			frameId = window.requestAnimationFrame( () => {
				frameId = null;
				sync();
			} );
		}
	};

	// A new layout may show another document, with its own filters. Read them before listening, so this sync is the only one.
	refreshStructureFilters();

	const cleanups = [
		subscribeToStructureFilters( scheduleSync ),
		subscribeToStructureChanges( scheduleSync ),
		listenTo(
			TREE_COMMANDS.map( ( command ) => commandEndEvent( command ) ),
			scheduleSync
		),
		listenTo( routeOpenEvent( 'navigator' ), () => {
			if ( isStale ) {
				isStale = false;
				scheduleSync();
			}
		} ),
	];

	sync();

	return () => {
		if ( null !== frameId ) {
			window.cancelAnimationFrame( frameId );
		}

		cleanups.forEach( ( cleanup ) => cleanup() );
	};
}
