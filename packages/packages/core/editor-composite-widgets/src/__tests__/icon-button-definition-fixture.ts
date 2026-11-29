import { type StyleDefinitionVariant } from '@elementor/editor-styles';

import { type CompositeWidgetDefinition } from '../types';

export const GLOBAL_CLASS_ID = 'g-123abc';

const desktopVariant = ( props: StyleDefinitionVariant[ 'props' ] ): StyleDefinitionVariant => ( {
	meta: { breakpoint: 'desktop', state: null },
	props,
	custom_css: null,
} );

const color = ( value: string ) => ( { $$type: 'color', value } );

export const ROOT_DEFAULT_VARIANT = desktopVariant( { padding: { $$type: 'size', value: { size: 12, unit: 'px' } } } );

export function createIconButtonDefinition(): CompositeWidgetDefinition {
	return {
		id: 'elementor/icon-button',
		version: 1,
		title: 'Icon button',
		template: {
			elType: 'e-flexbox',
			part: 'root',
			settings: {
				classes: { $$type: 'classes', value: [ GLOBAL_CLASS_ID ] },
			},
			elements: [
				{ elType: 'widget', widgetType: 'e-svg', part: 'icon' },
				{
					elType: 'widget',
					widgetType: 'e-paragraph',
					part: 'label',
					settings: { paragraph: { $$type: 'escaped-html', value: 'Click me' } },
				},
			],
		},
		style: {
			defaults: {
				root: { variants: [ ROOT_DEFAULT_VARIANT ] },
			},
			appearance: [
				{
					id: 'button_style',
					label: 'Button style',
					default: 'filled',
					options: [
						{
							id: 'filled',
							label: 'Filled',
							styles: {
								root: { variants: [ desktopVariant( { 'border-color': color( '#111111' ) } ) ] },
								label: { variants: [ desktopVariant( { color: color( '#ffffff' ) } ) ] },
							},
						},
						{
							id: 'outline',
							label: 'Outline',
							styles: {
								label: { variants: [ desktopVariant( { color: color( '#111111' ) } ) ] },
							},
						},
					],
				},
			],
		},
	};
}
