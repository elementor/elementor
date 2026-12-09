import { type ElementID, getElementInteractions, getElements } from '@elementor/editor-elements';
import { type NotificationData, notify } from '@elementor/editor-notifications';
import { __, sprintf } from '@wordpress/i18n';

import type { ElementInteractions } from '../types';
import { getInteractionsConfig } from './get-interactions-config';
import { EVENT_TRIGGER, extractString } from './prop-value-utils';

const ORPHANED_LISTENERS_NOTIFICATION_ID = 'interaction-event-listeners-orphaned';

export function getFiredEvents( interactions: ElementInteractions | undefined ): string[] {
	return ( interactions?.items ?? [] )
		.map( ( item ) => extractString( item.value.animation?.value.fires_event ) )
		.filter( Boolean );
}

function getListenedEvents( interactions: ElementInteractions | undefined ): string[] {
	return ( interactions?.items ?? [] )
		.filter( ( item ) => extractString( item.value.trigger ) === EVENT_TRIGGER )
		.map( ( item ) => extractString( item.value.animation?.value.event ) )
		.filter( Boolean );
}

export function findListenersOf(
	firedEvents: string[],
	excludedElementIds: ElementID[],
	remainingInteractions: ElementInteractions[] = []
): string[] {
	const survivingInteractions = [
		...getElements()
			.filter( ( element ) => ! excludedElementIds.includes( element.id as ElementID ) )
			.map( ( element ) => getElementInteractions( element.id as ElementID ) ),
		...remainingInteractions,
	];

	const stillFiredEvents = new Set( survivingInteractions.flatMap( getFiredEvents ) );
	const listenedEvents = new Set( survivingInteractions.flatMap( getListenedEvents ) );

	return [ ...new Set( firedEvents ) ].filter(
		( event ) => ! stillFiredEvents.has( event ) && listenedEvents.has( event )
	);
}

export function warnAboutOrphanedListeners( orphanedEvents: string[] ) {
	if ( ! orphanedEvents.length || ! getInteractionsConfig().codeInteractionsEnabled ) {
		return;
	}

	const notification: NotificationData = {
		type: 'default',
		id: ORPHANED_LISTENERS_NOTIFICATION_ID,
		message: sprintf(
			/* translators: %s: comma separated event names */
			__( 'Other interactions listen to the event(s) fired here: %s. They will stop running.', 'elementor' ),
			orphanedEvents.join( ', ' )
		),
	};

	notify( notification );
}
