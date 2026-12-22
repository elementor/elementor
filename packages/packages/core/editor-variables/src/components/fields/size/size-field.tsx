import * as React from 'react';
import { type KeyboardEvent, type RefObject } from 'react';
import { isUnitExtendedOption } from '@elementor/editor-controls';
import { type PropType } from '@elementor/editor-props';
import { InputAdornment, usePopupState } from '@elementor/ui';

import { useSizeFieldRefs } from '../../../hooks/use-size-field-refs';
import { useSizeValue } from '../../../hooks/use-size-value';
import { useUnitShortcuts } from '../../../hooks/use-unit-shortcuts';
import { GLOBAL_CUSTOM_SIZE_VARIABLE_KEY, sizeVariablePropTypeUtil } from '../../../prop-types/size-variable-prop-type';
import { type SizeValue } from '../../../types';
import { AUTO_UNIT_KEY, CUSTOM_UNIT_KEY } from '../../../utils/settings';
import { CustomSizePopover } from './custom-size-popover';
import { SizeInput } from './size-input';
import { UnitSelection } from './unit-selection';

type Props = {
	value: string;
	onChange: ( value: string ) => void;
	propType?: PropType;
	propTypeKey?: string;
	onPropTypeKeyChange?: ( key: string ) => void;
	ref?: RefObject< HTMLElement | null >;
	onKeyDown?: ( event: KeyboardEvent< HTMLElement > ) => void;
};

const RESTRICTED_INPUT_KEYS = [ 'e', 'E', '+', '-' ];

export const SizeField = ( {
	value,
	onChange,
	propType,
	onPropTypeKeyChange,
	propTypeKey,
	ref,
	onKeyDown,
}: Props ): JSX.Element => {
	const { anchorRef, setAnchorRef } = useSizeFieldRefs( ref );
	const popupState = usePopupState( { variant: 'popover' } );

	const openPopover = () => {
		popupState.open( anchorRef?.current );
	};

	const handleUnitChange = ( unit: SizeValue[ 'unit' ] ) => {
		if ( unit !== CUSTOM_UNIT_KEY && propTypeKey === GLOBAL_CUSTOM_SIZE_VARIABLE_KEY ) {
			onPropTypeKeyChange?.( sizeVariablePropTypeUtil.key );
		}

		if ( unit === CUSTOM_UNIT_KEY ) {
			onPropTypeKeyChange?.( GLOBAL_CUSTOM_SIZE_VARIABLE_KEY );
			openPopover();
		}
	};

	const { currentValue, units, setSize, setUnit } = useSizeValue(
		value,
		onChange,
		handleUnitChange,
		propType,
		propTypeKey
	);

	const handleShortcutKeys = useUnitShortcuts( currentValue?.unit, units, setUnit );
	const isUnitExtended = isUnitExtendedOption( currentValue.unit );

	const onSizeInputClick = ( event: React.MouseEvent ) => {
		const target = event.target;

		if ( target instanceof Element && target.closest( 'input' ) && currentValue.unit === CUSTOM_UNIT_KEY ) {
			openPopover();
		}
	};

	const shouldHighlightUnit = () => {
		return notAnEmptySize( currentValue.size ) || currentValue.unit === AUTO_UNIT_KEY;
	};

	return (
		<>
			<SizeInput
				ref={ setAnchorRef }
				type={ isUnitExtended ? 'text' : 'number' }
				value={ currentValue.size }
				onChange={ setSize }
				onKeyDown={ ( event ) => {
					if ( RESTRICTED_INPUT_KEYS.includes( event.key ) ) {
						event.preventDefault();
					}
					handleShortcutKeys( event );
					onKeyDown?.( event );
				} }
				InputProps={ {
					readOnly: isUnitExtended,
					onClick: onSizeInputClick,
					endAdornment: (
						<InputAdornment position="end">
							<UnitSelection
								options={ units }
								value={ currentValue.unit }
								onClick={ setUnit }
								showPrimaryColor={ shouldHighlightUnit() }
							/>
						</InputAdornment>
					),
				} }
			/>
			{ anchorRef?.current && popupState.isOpen && (
				<CustomSizePopover
					popupState={ popupState }
					anchorRef={ anchorRef }
					value={ currentValue.size as string }
					onChange={ setSize }
				/>
			) }
		</>
	);
};

const notAnEmptySize = ( value: number | string | undefined | null ) =>
	null !== value && undefined !== value && value !== '';
