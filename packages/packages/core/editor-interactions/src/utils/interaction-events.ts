import { COMPONENT_DOCUMENT_TYPE, getCurrentDocument } from '@elementor/editor-documents';
import { type ElementID, getContainer, getElementInteractions, getElements } from '@elementor/editor-elements';
import { type NotificationData, notify } from '@elementor/editor-notifications';
import { __, sprintf } from '@wordpress/i18n';

import type { ElementInteractions } from '../types';
import { getInteractionsConfig } from './get-interactions-config';
import { EVENT_TRIGGER, extractString } from './prop-value-utils';

const ORPHANED_LISTENERS_NOTIFICATION_ID = 'interaction-event-listeners-orphaned';

type DeclaredEventsProvider = ( elementId: ElementID ) => string[];

const declaredEventsProviders = new Set< DeclaredEventsProvider >();

// Events an element can receive that no interaction fires, for example from a widget's frontend handler.
export function registerDeclaredEventsProvider( provider: DeclaredEventsProvider ): () => void {
	declaredEventsProviders.add( provider );

	return () => declaredEventsProviders.delete( provider );
}

const getDeclaredEvents = ( elementId: ElementID ) =>
	[ ...declaredEventsProviders ].flatMap( ( provider ) => provider( elementId ) );

type EventKey = 'fires_event' | 'event';

function getEventNames( interactions: ElementInteractions | undefined, key: EventKey, trigger?: string ): string[] {
	return ( interactions?.items ?? [] )
		.filter( ( item ) => ! trigger || extractString( item.value.trigger ) === trigger )
		.map( ( item ) => extractString( item.value.animation?.value[ key ] ) )
		.filter( Boolean );
}

export const getFiredEvents = ( interactions: ElementInteractions | undefined ) =>
	getEventNames( interactions, 'fires_event' );

const getListenedEvents = ( interactions: ElementInteractions | undefined ) =>
	getEventNames( interactions, 'event', EVENT_TRIGGER );

export function getDocumentFiredEvents( excludedElementIds: ElementID[] = [] ): string[] {
	const firedEvents = getElements()
		.filter( ( element ) => ! excludedElementIds.includes( element.id as ElementID ) )
		.flatMap( ( element ) => getFiredEvents( getElementInteractions( element.id as ElementID ) ) );

	return [ ...new Set( firedEvents ) ];
}

const isComponentDocument = () => COMPONENT_DOCUMENT_TYPE === getCurrentDocument()?.type.value;

function getAncestorIds( elementId: ElementID ): ElementID[] {
	const ancestorIds: ElementID[] = [];

	for ( let parent = getContainer( elementId )?.parent; parent; parent = parent.parent ) {
		ancestorIds.push( parent.id as ElementID );
	}

	return ancestorIds;
}

export function getReachableFiredEvents( elementId: ElementID ): string[] {
	const declaredEvents = getDeclaredEvents( elementId );

	if ( isComponentDocument() ) {
		return [ ...new Set( [ ...getDocumentFiredEvents(), ...declaredEvents ] ) ];
	}

	const relatedIds = [
		...getAncestorIds( elementId ),
		...getElements( elementId ).map( ( element ) => element.id as ElementID ),
	];
	const firedEvents = relatedIds.flatMap( ( id ) => getFiredEvents( getElementInteractions( id ) ) );

	return [ ...new Set( [ ...firedEvents, ...declaredEvents ] ) ];
}

function getOrphanableListenedEvents( elementId: ElementID ): string[] {
	const declaredEvents = getDeclaredEvents( elementId );

	return getListenedEvents( getElementInteractions( elementId ) ).filter(
		( event ) => ! declaredEvents.includes( event )
	);
}

export function findListenersOf(
	firedEvents: string[],
	excludedElementIds: ElementID[],
	remainingInteractions: ElementInteractions[] = []
): string[] {
	if ( ! getInteractionsConfig().codeInteractionsEnabled ) {
		return [];
	}

	const survivingElementIds = getElements()
		.map( ( element ) => element.id as ElementID )
		.filter( ( id ) => ! excludedElementIds.includes( id ) );

	const stillFiredEvents = new Set( [
		...getDocumentFiredEvents( excludedElementIds ),
		...remainingInteractions.flatMap( getFiredEvents ),
	] );
	const listenedEvents = new Set( [
		...survivingElementIds.flatMap( getOrphanableListenedEvents ),
		...remainingInteractions.flatMap( getListenedEvents ),
	] );

	return [ ...new Set( firedEvents ) ].filter(
		( event ) => ! stillFiredEvents.has( event ) && listenedEvents.has( event )
	);
}

export function warnAboutOrphanedListeners( orphanedEvents: string[] ) {
	if ( ! orphanedEvents.length ) {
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
