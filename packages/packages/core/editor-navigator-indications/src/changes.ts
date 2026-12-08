import { type ElementID, getSelectedElements } from '@elementor/editor-elements';
import { ELEMENT_STYLE_CHANGE_EVENT } from '@elementor/editor-elements';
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

const getSelectedIds = (): StructureChange => {
	const ids = getSelectedElements().map( ( element ) => element.id );

	// Style and interaction edits are made on the selected elements. Anything else (e.g. AI or MCP) refreshes all rows.
	return ids.length ? ids : 'all';
};

// Calls `listener` when the Interactions or Custom CSS of elements may have changed, with the elements to update.
export function subscribeToStructureChanges( listener: ( change: StructureChange ) => void ) {
	const unsubscribes = [
		listenTo(
			[ windowEvent( 'elementor/element/update_interactions' ), windowEvent( ELEMENT_STYLE_CHANGE_EVENT ) ],
			() => listener( getSelectedIds() )
		),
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
		stylesRepository.subscribe( () => {
			invalidateGlobalStyles();
			listener( 'all' );
		} ),
	];

	return () => unsubscribes.forEach( ( unsubscribe ) => unsubscribe() );
}
