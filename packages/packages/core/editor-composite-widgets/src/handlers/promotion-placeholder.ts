import { __ } from '@wordpress/i18n';

import { COMPOSITE_WIDGETS_UPGRADE_URL } from '../panel/composite-widgets-promo';

// The class names match the click binding in `@elementor/editor-canvas`.
export function getPromotionPlaceholderHTML(): string {
	const title = escapeHTML( __( 'This custom widget is part of Elementor Pro', 'elementor' ) );
	const description = escapeHTML( __( 'Upgrade to show it on your site, or remove it from the page.', 'elementor' ) );
	const upgrade = escapeHTML( __( 'Unlock with Pro', 'elementor' ) );
	const remove = escapeHTML( __( 'Remove', 'elementor' ) );

	return `<div class="e-pro-promotion-placeholder">
		<i class="eicon-upgrade-crown-full e-pro-promotion-placeholder__icon" aria-hidden="true"></i>
		<div class="e-pro-promotion-placeholder__title">${ title }</div>
		<div class="e-pro-promotion-placeholder__description">${ description }</div>
		<div class="e-pro-promotion-placeholder__actions">
			<button type="button" class="e-pro-promotion-placeholder__remove-btn">${ remove }</button>
			<a class="e-pro-promotion-placeholder__unlock-btn" href="${ COMPOSITE_WIDGETS_UPGRADE_URL }" target="_blank" rel="noopener noreferrer">${ upgrade }</a>
		</div>
	</div>`;
}

function escapeHTML( text: string ): string {
	const element = document.createElement( 'span' );

	element.textContent = text;

	return element.innerHTML;
}
