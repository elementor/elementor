import * as React from 'react';
import { type ToggleButtonGroupItem, ToggleControl } from '@elementor/editor-controls';
import { BanIcon, PointerIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

import { StylesField, type StylesFieldLabelProps } from '../../../controls-registry/styles-field';
import { StylesFieldLayout } from '../../styles-field-layout';

type PointerEvents = 'auto' | 'none';

const POINTER_EVENTS_LABEL = __( 'Pointer events', 'elementor' );

const options: ToggleButtonGroupItem< PointerEvents >[] = [
	{
		value: 'auto',
		label: __( 'Auto', 'elementor' ),
		renderContent: ( { size } ) => <PointerIcon fontSize={ size } />,
		showTooltip: true,
	},
	{
		value: 'none',
		label: __( 'None', 'elementor' ),
		renderContent: ( { size } ) => <BanIcon fontSize={ size } />,
		showTooltip: true,
	},
];

export const PointerEventsField = ( { label = POINTER_EVENTS_LABEL }: StylesFieldLabelProps ) => {
	return (
		<StylesField bind="pointer-events" propDisplayName={ label }>
			<StylesFieldLayout label={ label }>
				<ToggleControl options={ options } />
			</StylesFieldLayout>
		</StylesField>
	);
};