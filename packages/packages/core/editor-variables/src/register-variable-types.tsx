import * as React from 'react';
import { colorPropTypeUtil, sizePropTypeUtil, stringPropTypeUtil } from '@elementor/editor-props';
import { BrushIcon, ExpandDiagonalIcon, RefreshIcon, RefreshOffIcon, TextIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

import { ColorField } from './components/fields/color-field';
import { FontField } from './components/fields/font-field';
import { SizeField } from './components/fields/size/size-field';
import { ColorIndicator } from './components/ui/color-indicator';
import { colorVariablePropTypeUtil } from './prop-types/color-variable-prop-type';
import { fontVariablePropTypeUtil } from './prop-types/font-variable-prop-type';
import { GLOBAL_CUSTOM_SIZE_VARIABLE_KEY, sizeVariablePropTypeUtil } from './prop-types/size-variable-prop-type';
import { isCoreAtLeast } from './utils/is-core-at-least';
import { isPropTypeCompatible } from './utils/prop-type-compatibility';
import { getAvailableUnits } from './utils/settings';
import { parseSizeValue } from './utils/transform-utils';
import { registerVariableType } from './variables-registry/variable-type-registry';

const parse = ( value: string, type?: string ) => {
	return parseSizeValue( value, undefined, undefined, type );
};

export function registerVariableTypes() {
	registerVariableType( {
		key: colorVariablePropTypeUtil.key,
		valueField: ColorField,
		icon: BrushIcon,
		propTypeUtil: colorVariablePropTypeUtil,
		fallbackPropTypeUtil: colorPropTypeUtil,
		variableType: 'color',
		startIcon: ( { value } ) => <ColorIndicator size="inherit" component="span" value={ value } />,
		defaultValue: '#ffffff',
		menuActionsFactory: ( { variable, variableId, handlers } ) => {
			const actions = [];

			if ( variable.sync_to_v3 ) {
				actions.push( {
					name: __( 'Stop syncing to Global Colors', 'elementor' ),
					icon: RefreshOffIcon,
					color: 'text.primary',
					onClick: () => handlers.onStopSync( variableId ),
				} );
			} else {
				actions.push( {
					name: __( 'Sync to Global Colors', 'elementor' ),
					icon: RefreshIcon,
					color: 'text.primary',
					onClick: () => handlers.onStartSync( variableId ),
				} );
			}

			return actions;
		},
	} );

	registerVariableType( {
		key: fontVariablePropTypeUtil.key,
		valueField: FontField,
		icon: TextIcon,
		propTypeUtil: fontVariablePropTypeUtil,
		fallbackPropTypeUtil: stringPropTypeUtil,
		variableType: 'font',
		defaultValue: 'Roboto',
	} );

	const commonSizeOptions = {
		valueField: SizeField,
		icon: ExpandDiagonalIcon,
		propTypeUtil: sizeVariablePropTypeUtil,
		fallbackPropTypeUtil: sizePropTypeUtil,
		variableType: 'size',
		valueTransformer: parse,
	};

	registerVariableType( {
		...commonSizeOptions,
		key: sizeVariablePropTypeUtil.key,
		defaultValue: '0px',
		selectionFilter: ( variables, propType ) => {
			const availableUnits = getAvailableUnits( propType );

			return variables.filter( ( variable ) => {
				const { unit } = parseSizeValue( variable.value );

				return availableUnits.includes( unit );
			} );
		},
		isCompatible: isPropTypeCompatible,
	} );

	if ( isCoreAtLeast( '3.35' ) ) {
		registerVariableType( {
			...commonSizeOptions,
			key: GLOBAL_CUSTOM_SIZE_VARIABLE_KEY,
			isCompatible: () => true,
		} );
	}
}
