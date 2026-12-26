import { EDITOR_ACTION_TIMEOUT_MS } from './constants';
import { getOpenControlledRegion } from './step-target';

const ELEMENTS_ROUTE = 'panel/elements';
const PREVIEW_SELECTOR = '#elementor-preview';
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

const waitFor = ( predicate, timeoutMs = EDITOR_ACTION_TIMEOUT_MS ) => new Promise( ( resolve ) => {
	const deadline = Date.now() + timeoutMs;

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

const ACTIONS = new Map( [
	[ 'open-atomic-elements', openAtomicElements ],
	[ 'open-my-widgets', openMyWidgets ],
	[ 'open-legacy-elements', openLegacyElements ],
] );

export const runStepAction = async ( action ) => {
	const run = ACTIONS.get( action );

	if ( ! run ) {
		return;
	}

	try {
		await run();
	} catch ( error ) {}
};

/**
 * Generated tours may only click editor chrome: an element of this document that is not part of the preview.
 *
 * @param {*} element
 * @return {boolean}
 */
export const isEditorChromeElement = ( element ) => {
	return element instanceof Element && document.contains( element ) && ! element.closest( PREVIEW_SELECTOR );
};

const DESTRUCTIVE_CONTROL_LABEL = /\b(publish|update|delete|discard|trash)\b/i;

const getControlLabel = ( element ) => {
	const label = element?.getAttribute?.( 'aria-label' ) || element?.getAttribute?.( 'title' ) || element?.textContent || '';

	return label.replace( /\s+/g, ' ' ).trim();
};

/**
 * Controls a tour must never click for the user: publishing, updating or deleting something. Such a step still
 * highlights the control, and the user clicks it themselves.
 *
 * @param {Element} element
 * @return {boolean}
 */
export const isDestructiveControl = ( element ) => DESTRUCTIVE_CONTROL_LABEL.test( getControlLabel( element ) );

const waitForFrames = ( count ) => new Promise( ( resolve ) => {
	const tick = ( left ) => ( left <= 0 ? resolve() : window.requestAnimationFrame( () => tick( left - 1 ) ) );

	tick( count );
} );

/**
 * Click a step target on behalf of the user, then wait for the UI it opens.
 *
 * @param {Element|null}  element
 * @param {Function|null} isSettled Predicate that turns true once the next target is on screen; without one,
 *                                  two frames are enough for a tab switch or a panel route change to render.
 * @return {Promise<boolean>} Whether the click happened.
 */
/**
 * Wait until `predicate` holds or `timeoutMs` passes.
 *
 * @param {Function} predicate
 * @param {number}   timeoutMs
 * @return {Promise<void>}
 */
export const waitForCondition = ( predicate, timeoutMs ) => waitFor( predicate, timeoutMs );

/**
 * A modal dialog of the editor (not the tour popover, not the preview) is open, e.g. "You have unsaved changes".
 *
 * @return {boolean}
 */
// Dialogs only: a menu or popover is something a tour points into, never a reason to pause it.
const BLOCKING_DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"], .MuiDialog-root';

export const isBlockingDialogOpen = () => {
	return Array.from( document.querySelectorAll( BLOCKING_DIALOG_SELECTOR ) ).some( ( dialog ) => {
		return ! dialog.classList.contains( 'driver-popover' ) &&
			! dialog.closest( PREVIEW_SELECTOR ) &&
			dialog.getBoundingClientRect().width > 0;
	} );
};

/**
 * Sections, tabs and toggles that are already open or selected must not be clicked again: the click would close them.
 *
 * @param {Element} element
 * @return {boolean}
 */
/**
 * A control that only reveals part of the editor: a tab, or a header that expands a section. A tour opens such a
 * control as soon as its step appears (the user should see what the step talks about), while buttons that insert
 * or change something wait for Next. Read it before driver.js highlights the element: driver overwrites
 * `aria-expanded` and `aria-controls` on the highlighted element.
 *
 * @param {Element|null} element
 * @return {boolean}
 */
export const isDisclosureControl = ( element ) => {
	if ( ! ( element instanceof Element ) ) {
		return false;
	}

	if ( 'tab' === element.getAttribute( 'role' ) ) {
		return true;
	}

	const ownsPopover = 'driver-popover-content' === element.getAttribute( 'aria-controls' );

	return ! ownsPopover && ( element.hasAttribute( 'aria-expanded' ) || element.hasAttribute( 'aria-controls' ) );
};

/**
 * Whether a disclosure control is open already: its tab is selected, or the region it controls is on screen.
 *
 * @param {Element|null} element
 * @return {boolean}
 */
export const isDisclosureOpen = ( element ) => isAlreadyActivated( element ) || Boolean( getOpenControlledRegion( element ) );

export const isAlreadyActivated = ( element ) => {
	// Driver.js marks the highlighted element itself with aria-expanded="true" (it "owns" the popover): not the UI's state.
	const ownsPopover = 'driver-popover-content' === element?.getAttribute?.( 'aria-controls' );
	const attributes = ownsPopover ? [ 'aria-selected', 'aria-pressed' ] : [ 'aria-expanded', 'aria-selected', 'aria-pressed' ];

	return attributes.some( ( attribute ) => 'true' === element?.getAttribute?.( attribute ) );
};

export const clickStepTarget = async ( element, isSettled = null ) => {
	if ( ! isEditorChromeElement( element ) || isDestructiveControl( element ) ) {
		return false;
	}

	try {
		element.click();
	} catch ( error ) {
		return false;
	}

	if ( isSettled ) {
		await waitFor( isSettled );
	} else {
		await waitForFrames( 2 );
	}

	return true;
};

/**
 * Open the context menu of an editor-chrome element, as a right-click would, then wait for the next target.
 *
 * @param {Element}       element
 * @param {Function|null} isSettled
 * @return {Promise<boolean>}
 */
export const rightClickStepTarget = async ( element, isSettled = null ) => {
	if ( ! isEditorChromeElement( element ) ) {
		return false;
	}

	try {
		const rect = element.getBoundingClientRect();
		const init = {
			bubbles: true,
			cancelable: true,
			button: 2,
			buttons: 2,
			clientX: rect.left + ( rect.width / 2 ),
			clientY: rect.top + ( rect.height / 2 ),
			view: window,
		};

		element.dispatchEvent( new MouseEvent( 'mousedown', init ) );
		element.dispatchEvent( new MouseEvent( 'mouseup', init ) );
		element.dispatchEvent( new MouseEvent( 'contextmenu', init ) );
	} catch ( error ) {
		return false;
	}

	if ( isSettled ) {
		await waitFor( isSettled );
	} else {
		await waitForFrames( 2 );
	}

	return true;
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
