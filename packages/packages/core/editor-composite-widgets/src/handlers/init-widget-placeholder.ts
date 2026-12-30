import { registerElementPlaceholderResolver } from '@elementor/editor-canvas';
import { type V1Element } from '@elementor/editor-elements';

import { getPromotionPlaceholderHTML } from './promotion-placeholder';
import { getPlaceholderState } from './widget-handlers';

export function initWidgetPlaceholder() {
	registerElementPlaceholderResolver( ( model ) => {
		const state = getPlaceholderState( model as unknown as V1Element[ 'model' ] );

		if ( state === 'promotion' ) {
			return getPromotionPlaceholderHTML();
		}

		return state === 'hidden' ? '' : null;
	} );
}
