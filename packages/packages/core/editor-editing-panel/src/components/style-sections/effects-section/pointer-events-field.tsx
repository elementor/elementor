import * as React from 'react';
import { type ToggleButtonGroupItem, ToggleControl, useBoundProp } from '@elementor/editor-controls';
import { stringPropTypeUtil } from '@elementor/editor-props';
import { BanIcon, PointerIcon } from '@elementor/icons';
import { Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { StylesField, type StylesFieldLabelProps } from '../../../controls-registry/styles-field';
import { StylesFieldLayout } from '../../styles-field-layout';
import { PointerEventsNoneAlert } from './pointer-events-none-alert';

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

const isPointerEventsNone = ( value: string | null, placeholder?: string | null ) =>
	value === 'none' || ( ! value && placeholder === 'none' );

const PointerEventsFieldContent = ( { label }: { label: string } ) => {
	const { value, placeholder } = useBoundProp( stringPropTypeUtil );

	return (
		<Stack>
			<StylesFieldLayout label={ label }>
				<ToggleControl options={ options } />
			</StylesFieldLayout>
			{ isPointerEventsNone( value, placeholder ) && <PointerEventsNoneAlert /> }
		</Stack>
	);
};

export const PointerEventsField = ( { label = POINTER_EVENTS_LABEL }: StylesFieldLabelProps ) => {
	return (
		<StylesField bind="pointer-events" propDisplayName={ label }>
			<PointerEventsFieldContent label={ label } />
		</StylesField>
	);
};
