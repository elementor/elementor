import { findSectionHiding, parseHandle, resolveTarget } from './resolve-target';
import { collectScreenLabels, type ScreenLabelEntry } from './screen-labels';

/** Time the editor gets to render after a revealing click. */
const REVEAL_SETTLE_MS = 300;

/** Never clicked to reveal something. */
const DESTRUCTIVE_CONTROL_LABEL = /\b(publish|update|delete|discard|trash)\b/i;

const wait = ( ms: number ) => new Promise< void >( ( resolve ) => setTimeout( resolve, ms ) );

const isActivated = ( entry: ScreenLabelEntry ): boolean =>
	true === entry.expanded ||
	true === entry.selected ||
	'true' === entry.element.getAttribute( 'aria-expanded' ) ||
	'true' === entry.element.getAttribute( 'aria-selected' );

/**
 * Bring a step's target on screen when it is not: click what revealed it during the walk, else the collapsed
 * section whose body holds it, else try the collapsed sections of its region one at a time, closing each that
 * did not help. Returns whether the target is on screen afterwards.
 * @param target Step target (a handle or a label).
 * @param opener The handle that revealed the target while the AI walked the path, when known.
 */
export const revealTarget = async ( target: string, opener?: string ): Promise< boolean > => {
	const shown = () => Boolean( resolveTarget( target ) );

	if ( shown() ) {
		return true;
	}

	const tryClick = async ( element: Element ): Promise< boolean > => {
		( element as HTMLElement ).click?.();
		await wait( REVEAL_SETTLE_MS );

		return shown();
	};

	if ( opener ) {
		const resolved = resolveTarget( opener );

		if (
			resolved &&
			! isActivated( resolved.entry ) &&
			! DESTRUCTIVE_CONTROL_LABEL.test( resolved.entry.label ) &&
			( await tryClick( resolved.element ) )
		) {
			return true;
		}
	}

	const hiding = findSectionHiding( target );

	if ( hiding && ( await tryClick( hiding ) ) ) {
		return true;
	}

	const region = parseHandle( target )?.region;
	const closed = collectScreenLabels().filter(
		( entry ) => 'section' === entry.kind && false === entry.expanded && ( ! region || entry.region === region )
	);

	for ( const header of closed ) {
		if ( await tryClick( header.element ) ) {
			return true;
		}

		( header.element as HTMLElement ).click?.();
		await wait( REVEAL_SETTLE_MS );
	}

	return false;
};
