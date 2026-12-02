import { useLayoutEffect, useRef } from 'react';

type PerfectScrollbarInstance = {
	isRtl: boolean;
	update: () => void;
	destroy: () => void;
};

type ExtendedWindow = Window & {
	PerfectScrollbar?: new ( element: HTMLElement, options: { suppressScrollX: boolean } ) => PerfectScrollbarInstance;
};

export function hasPerfectScrollbar() {
	return !! ( window as ExtendedWindow ).PerfectScrollbar;
}

/**
 * Gives the scroll container (the parent of the returned ref's element) the same overlay scrollbar the Legacy
 * elements panel uses, so the scrollbar only shows up on hover or while scrolling.
 * Runs before the first paint so the native scrollbar never flashes in before the overlay one takes over.
 * Falls back to the native scrollbar when the editor's PerfectScrollbar is not available.
 */
export function usePerfectScrollbar() {
	const contentRef = useRef< HTMLDivElement >( null );

	useLayoutEffect( () => {
		const content = contentRef.current;
		const container = content?.parentElement;
		const PerfectScrollbar = ( window as ExtendedWindow ).PerfectScrollbar;

		if ( ! content || ! container || ! PerfectScrollbar ) {
			return;
		}

		const scrollbar = new PerfectScrollbar( container, { suppressScrollX: true } );

		// The RTL is buggy, so keep it LTR, as the Legacy panel does.
		scrollbar.isRtl = false;

		const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver( () => scrollbar.update() ) : null;

		observer?.observe( content );

		return () => {
			observer?.disconnect();
			scrollbar.destroy();
		};
	}, [] );

	return contentRef;
}
