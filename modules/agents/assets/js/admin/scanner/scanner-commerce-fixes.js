import { __ } from '@wordpress/i18n';

import { FIX_WITH_ANGIE, FIX_WITH_INFO, FIX_WITH_MANUAL } from './scanner-constants';

const getCommerceFixes = () => ( {
	'pricing-info': {
		fixWith: FIX_WITH_ANGIE,
		whatItMeans: __( 'Agents read product prices from structured data. Without Product and Offer markup, they cannot tell what your products cost or whether they are in stock.', 'elementor' ),
		instruction: __( 'Add Product and Offer JSON-LD structured data to every product page of my WooCommerce store, including the product name, price, currency and availability.', 'elementor' ),
	},
	'guest-checkout': {
		fixWith: FIX_WITH_MANUAL,
		whatItMeans: __( 'Agents cannot log in on behalf of a shopper. If checkout requires an account, they cannot complete a purchase.', 'elementor' ),
		instruction: __( 'In WooCommerce, go to Settings > Accounts & Privacy and enable "Allow customers to place orders without an account".', 'elementor' ),
	},
	'ucp-support': {
		fixWith: FIX_WITH_MANUAL,
		whatItMeans: __( 'The Universal Commerce Protocol (UCP) lets agents discover your store and start a checkout in a standard way. This is a bonus check and does not lower your score.', 'elementor' ),
		instruction: __( 'In WooCommerce, go to Settings > Advanced > Features and turn on the UCP (WooCommerce AI) feature. Then make sure /.well-known/ucp on your site returns a profile.', 'elementor' ),
	},
	'acp-support': {
		fixWith: FIX_WITH_MANUAL,
		whatItMeans: __( 'The Agentic Commerce Protocol (ACP) lets agents place orders through checkout sessions. This is a bonus check and does not lower your score.', 'elementor' ),
		instruction: __( 'Agentic Checkout (ACP) is an experimental WooCommerce feature. It is off by default and has no setting in the admin, so ask your developer or host to enable the agentic_checkout feature. Newer WooCommerce versions replace it with UCP, so turning on UCP covers it.', 'elementor' ),
	},
	'ap2-support': {
		fixWith: FIX_WITH_INFO,
		whatItMeans: __( 'The Agent Payments Protocol (AP2) proves what a shopper authorized an agent to buy. It is verified by your payment provider, not by your site.', 'elementor' ),
		instruction: __( 'No action needed. Your payment provider handles AP2, and it does not affect your score.', 'elementor' ),
	},
} );

const normalizeCheckId = ( checkId ) => ( 'string' === typeof checkId ? checkId.trim().toLowerCase() : '' );

export const getCommerceFix = ( checkId ) => getCommerceFixes()[ normalizeCheckId( checkId ) ] ?? null;

export const getCommerceWhatItMeans = ( checkId ) => getCommerceFix( checkId )?.whatItMeans ?? '';
