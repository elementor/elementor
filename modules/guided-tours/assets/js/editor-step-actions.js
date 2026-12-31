import { EDITOR_ACTION_TIMEOUT_MS } from './constants';

const ELEMENTS_ROUTE = 'panel/elements';
const ELEMENTS_CATEGORIES_ROUTE = 'panel/elements/categories';
const ATOMIC_PANEL_ROUTE = 'panel/v2';
const ATOMIC_SELECTION = 'atomic';
const LEGACY_SELECTION = 'non_atomic';

const ATOMIC_SWITCH = '[data-guided-tour="atomic-elements-switch"]';
const LEGACY_SWITCH = '[data-guided-tour="legacy-elements-switch"]';
const ELEMENTS_TAB = '[data-guided-tour="elements-tab"]';
const MY_WIDGETS_TAB = '[data-guided-tour="my-widgets-tab"]';

const hasAttributeOn = ( selector, attribute ) => {
	return Array.from( document.querySelectorAll( selector ) )
		.some( ( element ) => 'true' === element.getAttribute( attribute ) );
};

const isPressed = ( selector ) => hasAttributeOn( selector, 'aria-pressed' );
const isSelected = ( selector ) => hasAttributeOn( selector, 'aria-selected' );
const isAtomicOpen = () => isPressed( ATOMIC_SWITCH );
const isLegacyOpen = () => isPressed( LEGACY_SWITCH );
const isElementsPanelOpen = () => isAtomicOpen() || isLegacyOpen();

const waitFor = ( predicate ) => new Promise( ( resolve ) => {
	const deadline = Date.now() + EDITOR_ACTION_TIMEOUT_MS;

	const poll = () => {
		let isDone = Date.now() >= deadline;

		try {
			isDone = isDone || Boolean( predicate() );
		} catch ( error ) {}

		if ( isDone ) {
			resolve();
			return;
		}

		window.requestAnimationFrame( poll );
	};

	poll();
} );

const click = ( selector ) => document.querySelector( selector )?.click();

const getPersistedSelection = () => {
	try {
		return window.elementorV2?.editorElementsPanel?.getElementsPanelSelection?.() ?? null;
	} catch ( error ) {
		return null;
	}
};

const getPanelOpenCheck = ( selection ) => {
	if ( ATOMIC_SELECTION === selection ) {
		return isAtomicOpen;
	}

	if ( LEGACY_SELECTION === selection ) {
		return isLegacyOpen;
	}

	return isElementsPanelOpen;
};

const ensureElementsRoute = async () => {
	if ( isElementsPanelOpen() ) {
		return;
	}

	window.$e.route( ELEMENTS_CATEGORIES_ROUTE );

	// The legacy switcher mounts with the route; the atomic redirect follows a frame later.
	await waitFor( getPanelOpenCheck( getPersistedSelection() ) );
};

const selectTab = async ( selector ) => {
	if ( ! document.querySelector( selector ) || isSelected( selector ) ) {
		return;
	}

	click( selector );

	await waitFor( () => isSelected( selector ) );
};

const ensureAtomicOpen = async () => {
	await ensureElementsRoute();

	if ( isLegacyOpen() ) {
		click( ATOMIC_SWITCH );
		await waitFor( isAtomicOpen );
	}
};

const openAtomicElements = async () => {
	await ensureAtomicOpen();
	await selectTab( ELEMENTS_TAB );
};

const openMyWidgets = async () => {
	await ensureAtomicOpen();
	await selectTab( MY_WIDGETS_TAB );
};

const openLegacyElements = async () => {
	await ensureElementsRoute();

	if ( isAtomicOpen() ) {
		click( LEGACY_SWITCH );
		await waitFor( isLegacyOpen );
	}
};

const openAiPanel = async () => {
	await window.elementorV2?.editorAngie?.openAngie?.( { prompt: '' } );
};

const ACTIONS = new Map( [
	[ 'open-atomic-elements', openAtomicElements ],
	[ 'open-my-widgets', openMyWidgets ],
	[ 'open-legacy-elements', openLegacyElements ],
	[ 'open-ai-panel', openAiPanel ],
] );

export const isEditorAction = ( action ) => ACTIONS.has( action );

export const runStepAction = async ( action ) => {
	const run = ACTIONS.get( action );

	if ( ! run ) {
		return;
	}

	try {
		await run();
	} catch ( error ) {}
};

export const captureEditorPanelState = () => {
	const snapshot = { selection: getPersistedSelection(), route: null, args: {} };

	try {
		snapshot.route = window.$e?.routes?.getCurrent?.( 'panel' ) || null;
		snapshot.args = { ...window.$e?.routes?.getCurrentArgs?.( 'panel' ) };
	} catch ( error ) {}

	return snapshot;
};

const shouldRestoreRoute = ( route ) => {
	return 'string' === typeof route &&
		'' !== route &&
		! route.startsWith( ELEMENTS_ROUTE ) &&
		ATOMIC_PANEL_ROUTE !== route;
};

export const restoreEditorPanelState = async ( snapshot ) => {
	if ( ! snapshot ) {
		return;
	}

	if ( snapshot.selection ) {
		await runStepAction( ATOMIC_SELECTION === snapshot.selection ? 'open-atomic-elements' : 'open-legacy-elements' );
	}

	if ( ! shouldRestoreRoute( snapshot.route ) ) {
		return;
	}

	try {
		window.$e.route( snapshot.route, snapshot.args ?? {} );
	} catch ( error ) {}
};
