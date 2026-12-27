import { __ } from '@wordpress/i18n';

export const getAdminInitialPrompts = () => [
	{
		label: __( 'What can you help me with?', 'elementor' ),
		value: __( 'What can you help me with?', 'elementor' ),
	},
	{
		label: __( 'Create a new page on my site', 'elementor' ),
		value: __( 'Create a new page on my site', 'elementor' ),
	},
	{
		label: __( 'Audit my site\'s pages and settings', 'elementor' ),
		value: __( 'Audit my site\'s pages and settings', 'elementor' ),
	},
	{
		label: __( 'Check my site\'s Agent Ready score', 'elementor' ),
		value: __( 'Check my site\'s Agent Ready score', 'elementor' ),
	},
];
