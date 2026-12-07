import { GLOBAL_STYLES_IMPORTED_EVENT } from '@elementor/editor-canvas';
import { getV1CurrentDocument } from '@elementor/editor-documents';
import {
	clearElementsPanelRestoreTab,
	type ElementsPanelTab,
	getPublishedElementsPanelTab,
} from '@elementor/editor-elements-panel';
import { __isPanelOpen as isPanelOpen } from '@elementor/editor-panels';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import {
	__privateIsRouteActive as isRouteActive,
	__privateRunCommand as runCommand,
} from '@elementor/editor-v1-adapters';

export type OpenContext = { kind: 'editor'; elementId: string } | { kind: 'other'; elementsTab: ElementsPanelTab };

type Session = {
	context: OpenContext;
	globalsChanged: boolean;
	documentId: number | null;
	skipElementsPanelRestore?: boolean;
};

type ExtendedWindow = Window & {
	elementor?: {
		selection?: { getElements?: () => Array< { model: { get: ( key: string ) => string } } > };
		getContainer?: ( id: string ) => unknown;
	};
};

const GLOBALS_CHANGED_EVENTS = [
	'classes:updated',
	'variables:updated',
	'default-styles:updated',
	GLOBAL_STYLES_IMPORTED_EVENT,
];
const EDITOR_ROUTE = 'panel/editor';
// Id of the V2 editing panel (editor-editing-panel/src/panel.ts). Atomic widgets open it instead of the V1 editor
// route; editor-editing-panel is not imported here to avoid a dependency on it.
const EDITING_PANEL_ID = 'editing-panel';

let pendingContext: OpenContext | null = null;
let session: Session | null = null;

function getSelectedElementId(): string | null {
	return ( window as ExtendedWindow ).elementor?.selection?.getElements?.()[ 0 ]?.model.get( 'id' ) ?? null;
}

// Reads the live V1 document, not the store: during a document switch the store keeps the previous id until the
// new document is opened, while V1 has no current document between unload and load.
export function readCurrentDocumentId(): number | null {
	return getV1CurrentDocument()?.id ?? null;
}

function readOpenContext(): OpenContext {
	const elementId = getSelectedElementId();
	const cameFromEditor = isEditorExperienceEnabled()
		? isRouteActive( EDITOR_ROUTE ) || isPanelOpen( EDITING_PANEL_ID )
		: true;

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
	pendingContext = readOpenContext();
}

export function startSession() {
	if ( session && ! pendingContext ) {
		return;
	}

	// A restore tab left over from an earlier close that never reached the atomic panel must not leak into this one.
	clearElementsPanelRestoreTab();

	// A fresh capture means a new open. Replace a stale session instead of dropping the capture, but keep its
	// globals-changed flag since the document was never reloaded for it.
	const globalsChanged = session?.globalsChanged ?? false;

	if ( session ) {
		removeListeners();
	}

	session = { context: pendingContext ?? readOpenContext(), globalsChanged, documentId: readCurrentDocumentId() };
	pendingContext = null;

	GLOBALS_CHANGED_EVENTS.forEach( ( eventName ) => window.addEventListener( eventName, handleGlobalsChanged ) );
}

function removeListeners() {
	GLOBALS_CHANGED_EVENTS.forEach( ( eventName ) => window.removeEventListener( eventName, handleGlobalsChanged ) );
}

// For exits that go to a panel other than the atomic elements panel (e.g. the Legacy one), which would never consume it.
export function skipElementsPanelRestore() {
	if ( session ) {
		session.skipElementsPanelRestore = true;
	}
}

export function hasActiveSession() {
	return session !== null;
}

export function endSession() {
	pendingContext = null;

	if ( ! session ) {
		return null;
	}

	const ended = session;

	session = null;

	removeListeners();

	return ended;
}

export function selectElement( elementId: string ) {
	const container = ( window as ExtendedWindow ).elementor?.getContainer?.( elementId );

	void runCommand( 'document/elements/select', { container } ).catch( () => {} );
}
