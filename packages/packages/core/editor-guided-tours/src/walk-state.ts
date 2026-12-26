import { resolveTarget } from './resolve-target';
import { collectScreenLabels, type ScreenLabel, type ScreenLabelEntry, toScreenLabel } from './screen-labels';

/** Time the editor gets to render after a restoring click. */
const RESTORE_SETTLE_MS = 300;

/** A walk that is not followed by another open or a tour within this time is undone on its own. */
const WALK_IDLE_MS = 20000;

export const CURTAIN_ID = 'elementor-guided-tour-curtain';

/** The AI chat panel stays readable while the tour is prepared, so the curtain stops at its edge. */
const AI_PANEL_SELECTOR = 'aside[aria-label="Angie"]';

/** The top bar stays visible too: the user keeps the document name and Publish in sight. */
const TOP_BAR_SELECTOR = '#elementor-editor-wrapper-v2 > header, header.MuiAppBar-root';

const wait = ( ms: number ) => new Promise< void >( ( resolve ) => setTimeout( resolve, ms ) );

type HistoryItem = { get: ( key: string ) => unknown };
type HistoryManager = { items: { length: number; at: ( index: number ) => HistoryItem | undefined } };

/** The v1 undo history of the open document; null where the editor is not loaded. */
const getHistory = (): HistoryManager | null => {
	const editor = (
		window as unknown as { elementor?: { documents?: { getCurrent?: () => { history?: HistoryManager } } } }
	 ).elementor;

	return editor?.documents?.getCurrent?.()?.history ?? null;
};

const runUndo = () => {
	const commands = ( window as unknown as { $e?: { run?: ( command: string ) => unknown } } ).$e;

	commands?.run?.( 'document/history/undo' );
};

let historyMark: number | null = null;

/** How many page changes the walk has made since it started: the history items added on top of the mark that are still done. */
export const countWalkChanges = (): number => {
	const history = getHistory();

	if ( ! history || null === historyMark ) {
		return 0;
	}

	let count = 0;

	for ( let index = 0; index < history.items.length - historyMark; index++ ) {
		if ( 'not_applied' === history.items.at( index )?.get( 'status' ) ) {
			count++;
		}
	}

	return count;
};

/** A click in the walk that changed the page (added an item, applied a value) is taken back, newest first. */
const undoWalkChanges = () => {
	for ( let changes = countWalkChanges(); changes > 0; changes-- ) {
		runUndo();
	}

	historyMark = null;
};

type ToursI18n = {
	preparingTour?: string;
	preparingLooking?: string;
	preparingChecking?: string;
	preparingAlmost?: string;
};

const i18n = (): ToursI18n =>
	( window as unknown as { elementorGuidedToursConfig?: { i18n?: ToursI18n } } ).elementorGuidedToursConfig?.i18n ??
	{};

/** The headline advances while the AI works, so a long preparation does not look stuck. */
const PHASE_MS = 6000;

const phases = () => [
	i18n().preparingTour ?? 'Preparing your tour…',
	i18n().preparingLooking ?? 'Looking around the editor…',
	i18n().preparingChecking ?? 'Checking each step…',
	i18n().preparingAlmost ?? 'Almost there…',
];

const LABEL_CLASS = `${ CURTAIN_ID }-label`;

let phaseTimer: ReturnType< typeof setInterval > | null = null;

const startPhases = ( label: HTMLElement ) => {
	let index = 0;

	phaseTimer = setInterval( () => {
		const list = phases();

		index = Math.min( index + 1, list.length - 1 );
		label.textContent = list[ index ];

		if ( index === list.length - 1 && phaseTimer ) {
			clearInterval( phaseTimer );
			phaseTimer = null;
		}
	}, PHASE_MS );
};

const stopPhases = () => {
	if ( phaseTimer ) {
		clearInterval( phaseTimer );
		phaseTimer = null;
	}
};

/**
 * While the AI opens panels and menus to learn the path, the user sees a curtain instead of the editor jumping
 * around; it comes down when the tour is offered or the walk is undone.
 */
const showCurtain = () => {
	if ( document.getElementById( CURTAIN_ID ) ) {
		return;
	}

	const curtain = document.createElement( 'div' );

	curtain.id = CURTAIN_ID;
	curtain.setAttribute( 'role', 'status' );
	curtain.setAttribute( 'aria-live', 'polite' );
	curtain.style.cssText =
		'position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;' +
		'background:rgba(255,255,255,.94);font:500 16px/1.4 Roboto,Arial,sans-serif;color:#0c0d0e;';

	const topBar = document.querySelector( TOP_BAR_SELECTOR )?.getBoundingClientRect();

	if ( topBar && topBar.height > 0 ) {
		curtain.style.top = `${ Math.max( 0, topBar.bottom ) }px`;
	}

	const aiPanel = document.querySelector( AI_PANEL_SELECTOR )?.getBoundingClientRect();

	if ( aiPanel && aiPanel.width > 0 ) {
		if ( aiPanel.left > window.innerWidth / 2 ) {
			curtain.style.right = `${ Math.max( 0, window.innerWidth - aiPanel.left ) }px`;
		} else {
			curtain.style.left = `${ Math.max( 0, aiPanel.right ) }px`;
		}
	}

	const label = document.createElement( 'div' );
	const track = document.createElement( 'div' );
	const bar = document.createElement( 'div' );
	const style = document.createElement( 'style' );

	label.className = LABEL_CLASS;
	// The strings may be untranslated on an RTL site; each line keeps its own direction so "…" stays at the end.
	label.setAttribute( 'dir', 'auto' );
	label.textContent = phases()[ 0 ];
	track.style.cssText =
		'width:240px;height:4px;margin-top:16px;border-radius:2px;background:#e6e8ea;overflow:hidden;';
	bar.style.cssText =
		'width:40%;height:100%;border-radius:2px;background:#c00bb9;' +
		'animation:elementor-guided-tour-curtain-slide 1.2s ease-in-out infinite;';
	style.textContent =
		'@keyframes elementor-guided-tour-curtain-slide{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}';
	curtain.style.flexDirection = 'column';
	track.appendChild( bar );
	curtain.append( style, label, track );
	document.body.appendChild( curtain );
	startPhases( label );
};

const hideCurtain = () => {
	stopPhases();
	document.getElementById( CURTAIN_ID )?.remove();
};

let idleTimer: ReturnType< typeof setTimeout > | null = null;

const armIdleRestore = () => {
	if ( idleTimer ) {
		clearTimeout( idleTimer );
	}

	idleTimer = setTimeout( () => {
		idleTimer = null;
		void restoreWalk();
	}, WALK_IDLE_MS );
};

const disarmIdleRestore = () => {
	if ( idleTimer ) {
		clearTimeout( idleTimer );
		idleTimer = null;
	}
};

/**
 * What the editor looked like before the AI started opening things to learn a tour's path: the selected rail item
 * and tabs, and which sections were open. The tour is offered from this state, so its clicks happen for real.
 */
let snapshot: ScreenLabel[] | null = null;

export const rememberWalkStart = () => {
	if ( ! snapshot ) {
		snapshot = collectScreenLabels().map( toScreenLabel );
		historyMark = getHistory()?.items.length ?? null;
	}

	showCurtain();
	armIdleRestore();
};

export const hasWalkToRestore = () => null !== snapshot;

/**
 * Every label screen-labels has listed since the last tour: a step whose target is not on screen when the tour
 * is planned may only count on it when the AI has actually seen it behind a click, never from a guess.
 */
let seen: ScreenLabelEntry[] = [];

export const rememberSeen = ( entries: ScreenLabelEntry[] ) => {
	const known = new Set( seen.map( ( entry ) => `${ entry.region }:${ entry.label }` ) );

	for ( const entry of entries ) {
		const key = `${ entry.region }:${ entry.label }`;

		if ( ! known.has( key ) ) {
			known.add( key );
			seen.push( entry );
		}
	}
};

export const wasSeen = ( target: string ) => Boolean( resolveTarget( target, seen ) );

/** Which `open` handle made each revealed handle appear, so a tour can open the same thing at run time. */
let revealedBy = new Map< string, string >();

export const rememberRevealedBy = ( revealed: string[], opener: string ) => {
	for ( const handle of revealed ) {
		if ( ! revealedBy.has( handle ) ) {
			revealedBy.set( handle, opener );
		}
	}
};

/**
 * The handle that revealed a target during the walk, when one did.
 * @param target
 */
export const getOpener = ( target: string ): string | undefined => {
	const resolved = resolveTarget( target, seen );

	return resolved ? revealedBy.get( resolved.entry.handle ) : undefined;
};

export const forgetSeen = () => {
	seen = [];
	revealedBy = new Map();
};

export const forgetWalk = () => {
	snapshot = null;
	historyMark = null;
	forgetSeen();
	disarmIdleRestore();
	hideCurtain();
};

const closeOpenMenus = () => {
	document
		.querySelectorAll< HTMLElement >( '.MuiPopover-root > .MuiBackdrop-root, .MuiMenu-root > .MuiBackdrop-root' )
		.forEach( ( backdrop ) => backdrop.click() );
};

const click = ( handle: string ) => {
	const resolved = resolveTarget( handle );

	( resolved?.element as HTMLElement | undefined )?.click?.();

	return Boolean( resolved );
};

/**
 * Put the editor back as it was before the walk: close menus, re-select what was selected, collapse what was
 * closed. Best effort; whatever cannot be found again is left alone.
 */
export const restoreWalk = async (): Promise< boolean > => {
	if ( ! snapshot ) {
		return false;
	}

	const before = snapshot;

	snapshot = null;
	disarmIdleRestore();
	closeOpenMenus();
	undoWalkChanges();
	await wait( RESTORE_SETTLE_MS );

	const now = collectScreenLabels().map( toScreenLabel );
	const nowByHandle = new Map( now.map( ( item ) => [ item.handle, item ] ) );
	const reselect = before.filter(
		( item ) => true === item.selected && false === nowByHandle.get( item.handle )?.selected
	);

	for ( const item of reselect ) {
		if ( click( item.handle ) ) {
			await wait( RESTORE_SETTLE_MS );
		}
	}

	const current = collectScreenLabels().map( toScreenLabel );
	const beforeByHandle = new Map( before.map( ( item ) => [ item.handle, item ] ) );
	const collapse = current.filter(
		( item ) =>
			'section' === item.kind && true === item.expanded && false === beforeByHandle.get( item.handle )?.expanded
	);

	for ( const item of collapse ) {
		click( item.handle );
	}

	if ( collapse.length ) {
		await wait( RESTORE_SETTLE_MS );
	}

	hideCurtain();

	return true;
};
