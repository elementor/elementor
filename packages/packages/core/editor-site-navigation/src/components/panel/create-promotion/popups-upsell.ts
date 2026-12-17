import { PopupTemplateIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

import { type SiteContentCreatePromotion } from '../../../content-types';

/** Section id Pro registers its Popups content type under. */
export const POPUPS_CONTENT_TYPE_SLUG = 'popups';

export const POPUPS_UPSELL_ICON = PopupTemplateIcon;

/** Shown in the "Add new" menu while no Popups content type is registered (Pro inactive). */
export function getPopupsUpsellPromotion(): SiteContentCreatePromotion {
	return {
		title: __( 'Popups', 'elementor' ),
		content: __( 'Upgrade to continue creating and editing popups.', 'elementor' ),
		trackingTargetName: 'popups',
		upgradeUrl: 'https://go.elementor.com/go-pro-site-content-popups/',
	};
}
