import { focusElementPanel } from '@elementor/editor-editing-panel';
import { __, _n, sprintf } from '@wordpress/i18n';

import { getCustomCssStyleId, getInteractionCount } from './data/layer-data';
import { isV4Element } from './legacy/is-v4-element';
import { type LegacyModel, type NavigatorBadge } from './legacy/types';
import { getIndicationVisibility } from './store/indication-visibility';

// The stable section name (not its translated title), shared by the Core promotion and Pro's Custom CSS section.
export const CUSTOM_CSS_SECTION_NAME = 'Custom CSS';

const getId = ( model: LegacyModel ) => model.get( 'id' ) as string;

function getInteractionsBadge( model: LegacyModel ): NavigatorBadge | null {
	const count = getInteractionCount( model );

	if ( ! count ) {
		return null;
	}

	return {
		id: 'interactions',
		icon: 'eicon-flash',
		title: __( 'Open item interactions', 'elementor' ),
		label: sprintf(
			/* translators: %d: Number of interactions. */
			_n(
				'Open item interactions (%d interaction)',
				'Open item interactions (%d interactions)',
				count,
				'elementor'
			),
			count
		),
		countLabel: count > 1 ? String( count ) : '',
		replacesIndicator: 'motionFX',
		onClick: () => focusElementPanel( { elementId: getId( model ), tab: 'interactions' } ),
	};
}

function getCustomCssBadge( model: LegacyModel ): NavigatorBadge | null {
	const styleId = getCustomCssStyleId( model );

	if ( ! styleId ) {
		return null;
	}

	return {
		id: 'custom-css',
		icon: 'eicon-code-bold',
		label: __( 'Open item Custom CSS', 'elementor' ),
		replacesIndicator: 'customCSS',
		onClick: () =>
			focusElementPanel( {
				elementId: getId( model ),
				tab: 'style',
				styleId,
				styleSection: CUSTOM_CSS_SECTION_NAME,
			} ),
	};
}

export function addIndicationBadges( badges: NavigatorBadge[], model: LegacyModel ): NavigatorBadge[] {
	if ( ! isV4Element( model ) ) {
		return badges;
	}

	const visibility = getIndicationVisibility();
	const indicationBadges = [
		visibility.interactions ? getInteractionsBadge( model ) : null,
		visibility.css ? getCustomCssBadge( model ) : null,
	].filter( ( badge ): badge is NavigatorBadge => !! badge );

	return [ ...badges, ...indicationBadges ];
}

export function matchesStructureFilters( model: LegacyModel, filters: { interactions: boolean; css: boolean } ) {
	if ( ! isV4Element( model ) ) {
		return false;
	}

	return (
		( filters.interactions && getInteractionCount( model ) > 0 ) ||
		( filters.css && !! getCustomCssStyleId( model ) )
	);
}
