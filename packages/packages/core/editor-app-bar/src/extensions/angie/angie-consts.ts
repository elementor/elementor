import { __ } from '@wordpress/i18n';

export const ANGIE_GUIDE_TOGGLE_EVENT = 'elementor/editor/toggle-angie-guide';
export const CREATE_WIDGET_EVENT = 'elementor/editor/create-widget';

export const ANGIE_BUTTON_ARIA_LABEL = __( 'AI Assistant', 'elementor' );

export const ANGIE_PROMOTION_IMAGE_URL = 'https://assets.elementor.com/packages/v1/images/angie-promotion.svg';

export const ANGIE_LEARN_MORE_URL = 'https://go.elementor.com/angie-learn-more';

export const ANGIE_DESCRIPTION = __(
	'The AI Assistant lets you generate custom widgets, sections, and code using simple instructions.',
	'elementor'
);

export const AI_WIDGET_CTA_VIEWED_EVENT = 'ai_widget_cta_viewed' as const;
export const ANGIE_TOP_BAR_PROMOTION_IMAGE_URL =
	'https://assets.elementor.com/packages/v1/images/angie-top-bar-promotion-0926.svg';
export const ANGIE_TOP_BAR_DESCRIPTION = __(
	'Describe what you want to build in plain language and the AI Assistant generates it in native Elementor structure, fully editable and customizable.',
	'elementor'
);
