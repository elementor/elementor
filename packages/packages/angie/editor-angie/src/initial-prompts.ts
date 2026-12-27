import { type PromptSuggestion } from '@elementor/editor-angie-sdk';
import { __ } from '@wordpress/i18n';

export const getEditorInitialPrompts = (): PromptSuggestion[] => [
	{
		label: __( 'Create an Atomic widget', 'elementor' ),
		value: __( 'Create an Atomic widget', 'elementor' ),
	},
	{
		label: __( 'Create advanced interactions', 'elementor' ),
		value: __( 'Create advanced interactions', 'elementor' ),
	},
	{
		label: __( 'Build a section', 'elementor' ),
		value: __( 'Build a section', 'elementor' ),
	},
	{
		label: __( 'Modify an existing Atomic widget', 'elementor' ),
		value: __( 'Modify an existing Atomic widget', 'elementor' ),
	},
];
