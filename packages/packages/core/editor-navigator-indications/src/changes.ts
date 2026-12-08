import { type ElementID } from '@elementor/editor-elements';
import { stylesRepository } from '@elementor/editor-styles-repository';
import {
	__privateListenTo as listenTo,
	commandEndEvent,
	type CommandEvent,
	windowEvent,
} from '@elementor/editor-v1-adapters';

import { invalidateGlobalStyles } from './data/layer-data';
import { isPreferencesChange } from './legacy/preferences';

// Which elements' indications may have changed: some elements, or all of them.
export type StructureChange = ElementID[] | 'all';

type SettingsCommandArgs = {
	container?: { id: string };
	containers?: { id: string }[];
	settings?: Record< string, unknown >;
};

const FULL_REFRESH_COMMANDS = [
	'document/history/undo',
	'document/history/redo',
	'document/elements/paste-style',
	'document/elements/reset-style',
];

// Calls `listener` when the Interactions or Custom CSS of elements may have changed, with the elements to update.
export function subscribeToStructureChanges( listener: ( change: StructureChange ) => void ) {
	const unsubscribes = [
		// The event doesn't say which element changed, and AI or MCP may edit an unselected one.
		listenTo( windowEvent( 'elementor/element/update_interactions' ), () => listener( 'all' ) ),
		listenTo( commandEndEvent( 'document/elements/settings' ), ( event ) => {
			const { container, containers, settings } = ( event as CommandEvent< SettingsCommandArgs > ).args ?? {};

			if ( isPreferencesChange( settings ) ) {
				listener( 'all' );

				return;
			}

			const ids = [ container, ...( containers ?? [] ) ].flatMap( ( item ) => ( item?.id ? [ item.id ] : [] ) );

			listener( ids.length ? ids : 'all' );
		} ),
		listenTo(
			FULL_REFRESH_COMMANDS.map( ( command ) => commandEndEvent( command ) ),
			() => listener( 'all' )
		),
		// Covers local style edits too: the document elements styles provider notifies on every one.
		stylesRepository.subscribe( () => {
			invalidateGlobalStyles();
			listener( 'all' );
		} ),
	];

	return () => unsubscribes.forEach( ( unsubscribe ) => unsubscribe() );
}
