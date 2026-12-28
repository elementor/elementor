import { type ElementID, getContainer, selectElement } from '@elementor/editor-elements';
import { __privateRunCommand as runCommand } from '@elementor/editor-v1-adapters';

type WindowWithScrollHelper = Window & {
	elementor?: { helpers?: { scrollToView?: ( element: unknown, timeout?: number ) => void } };
};

const SCROLL_TO_VIEW_DELAY_MS = 200;

export function editSlot( slotId: ElementID ) {
	runCommand( 'navigator/open' );
	selectElement( slotId );

	const domElement = getContainer( slotId )?.view?.getDomElement?.();

	if ( domElement ) {
		( window as unknown as WindowWithScrollHelper ).elementor?.helpers?.scrollToView?.(
			domElement,
			SCROLL_TO_VIEW_DELAY_MS
		);
	}
}
