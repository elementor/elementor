import { type ElementsPanelTab, getPublishedElementsPanelTab } from '@elementor/editor-elements-panel';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import {
	__privateIsRouteActive as isRouteActive,
	__privateRunCommand as runCommand,
} from '@elementor/editor-v1-adapters';

export type OpenContext = { kind: 'editor'; elementId: string } | { kind: 'other'; elementsTab: ElementsPanelTab };

type Session = {
	context: OpenContext;
	globalsChanged: boolean;
};

type ExtendedWindow = Window & {
	elementor?: {
		selection?: { getElements?: () => Array< { model: { get: ( key: string ) => string } } > };
		getContainer?: ( id: string ) => unknown;
	};
};

const GLOBALS_CHANGED_EVENTS = [ 'classes:updated', 'variables:updated', 'default-styles:updated' ];
const EDITOR_ROUTE = 'panel/editor';

let pendingContext: OpenContext | null = null;
let session: Session | null = null;

function getSelectedElementId(): string | null {
	return ( window as ExtendedWindow ).elementor?.selection?.getElements?.()[ 0 ]?.model.get( 'id' ) ?? null;
}

function readOpenContext(): OpenContext {
	const elementId = getSelectedElementId();
	const cameFromEditor = isEditorExperienceEnabled() ? isRouteActive( EDITOR_ROUTE ) : true;

	if ( elementId && cameFromEditor ) {
		return { kind: 'editor', elementId };
	}

	return { kind: 'other', elementsTab: getPublishedElementsPanelTab() };
}

function handleGlobalsChanged() {
	if ( session ) {
		session.globalsChanged = true;
	}
}

export function captureOpenContext() {
	if ( session ) {
		return;
	}

	pendingContext = readOpenContext();
}

export function startSession() {
	if ( session ) {
		pendingContext = null;

		return;
	}

	session = { context: pendingContext ?? readOpenContext(), globalsChanged: false };
	pendingContext = null;

	GLOBALS_CHANGED_EVENTS.forEach( ( eventName ) => window.addEventListener( eventName, handleGlobalsChanged ) );
}

export function endSession() {
	pendingContext = null;

	if ( ! session ) {
		return null;
	}

	const ended = session;

	session = null;

	GLOBALS_CHANGED_EVENTS.forEach( ( eventName ) => window.removeEventListener( eventName, handleGlobalsChanged ) );

	return ended;
}

export function selectElement( elementId: string ) {
	const container = ( window as ExtendedWindow ).elementor?.getContainer?.( elementId );

	void runCommand( 'document/elements/select', { container } ).catch( () => {} );
}
