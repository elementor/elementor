import { resolveTarget } from './resolve-target';
import { collectScreenLabels, type ScreenLabel, toScreenLabel } from './screen-labels';

/** Time the editor gets to render after a restoring click. */
const RESTORE_SETTLE_MS = 300;

const wait = ( ms: number ) => new Promise< void >( ( resolve ) => setTimeout( resolve, ms ) );

/**
 * What the editor looked like before the AI started opening things to learn a tour's path: the selected rail item
 * and tabs, and which sections were open. The tour is offered from this state, so its clicks happen for real.
 */
let snapshot: ScreenLabel[] | null = null;

export const rememberWalkStart = () => {
	if ( ! snapshot ) {
		snapshot = collectScreenLabels().map( toScreenLabel );
	}
};

export const hasWalkToRestore = () => null !== snapshot;

export const forgetWalk = () => {
	snapshot = null;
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
	closeOpenMenus();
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

	return true;
};
