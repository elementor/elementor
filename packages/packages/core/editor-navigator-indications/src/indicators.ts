import { CUSTOM_CSS_SECTION_NAME, focusElementPanel } from '@elementor/editor-editing-panel';
import { __, _n, sprintf } from '@wordpress/i18n';

import { isCustomCssAvailable } from './config';
import { getCustomCssStyleId, getInteractionCount } from './data/layer-data';
import { registerNavigatorIndicator } from './legacy/navigator';
import { isIndicationShown } from './legacy/preferences';
import { type LegacyModel } from './legacy/types';

export const INTERACTIONS_INDICATOR = 'structureInteractions';
export const CUSTOM_CSS_INDICATOR = 'structureCustomCss';

const getId = ( model: LegacyModel ) => model.get( 'id' ) as string;

export function hasInteractions( model: LegacyModel ) {
	return getInteractionCount( model ) > 0;
}

export function hasCustomCss( model: LegacyModel ) {
	return isCustomCssAvailable() && !! getCustomCssStyleId( model );
}

// Always-visible indicators next to the row title in the Structure panel (see `renderIndicators` in the navigator element).
export function registerIndicators() {
	registerNavigatorIndicator( INTERACTIONS_INDICATOR, {
		title: __( 'Open item interactions', 'elementor' ),
		icon: 'flash',
		inline: true,
		isActive: ( model ) => isIndicationShown( 'interactions' ) && hasInteractions( model ),
		getCount: getInteractionCount,
		getLabel: ( model ) => {
			const count = getInteractionCount( model );

			return sprintf(
				/* translators: %d: Number of interactions. */
				_n(
					'Open item interactions (%d interaction)',
					'Open item interactions (%d interactions)',
					count,
					'elementor'
				),
				count
			);
		},
		onClick: ( model ) => focusElementPanel( { elementId: getId( model ), tab: 'interactions' } ),
	} );

	registerNavigatorIndicator( CUSTOM_CSS_INDICATOR, {
		title: __( 'Open item Custom CSS', 'elementor' ),
		icon: 'code-bold',
		inline: true,
		isActive: ( model ) => isIndicationShown( 'css' ) && hasCustomCss( model ),
		onClick: ( model ) =>
			focusElementPanel( {
				elementId: getId( model ),
				tab: 'style',
				styleId: getCustomCssStyleId( model ) ?? undefined,
				styleSection: CUSTOM_CSS_SECTION_NAME,
			} ),
	} );
}
