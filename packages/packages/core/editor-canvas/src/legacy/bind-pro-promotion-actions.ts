import { type ElementView } from './types';

const REMOVE_BUTTON_SELECTOR = '.e-pro-promotion-placeholder__remove-btn';
const UNLOCK_BUTTON_SELECTOR = '.e-pro-promotion-placeholder__unlock-btn';

type PromotionView = Pick< ElementView, '$el' | 'container' >;

export function bindProPromotionActions( view: PromotionView ) {
	unbindProPromotionActions( view );

	view.$el.on( 'click', REMOVE_BUTTON_SELECTOR, ( e: Event ) => {
		e.preventDefault();
		e.stopPropagation();

		( window as unknown as { $e: { run: ( command: string, args: object ) => void } } ).$e.run(
			'document/elements/delete',
			{ container: view.container }
		);
	} );

	// The unlock link opens its own URL; it shouldn't also select the element.
	view.$el.on( 'click', UNLOCK_BUTTON_SELECTOR, ( e: Event ) => {
		e.stopPropagation();
	} );
}

export function unbindProPromotionActions( view: PromotionView ) {
	view.$el.off( 'click', REMOVE_BUTTON_SELECTOR );
	view.$el.off( 'click', UNLOCK_BUTTON_SELECTOR );
}
