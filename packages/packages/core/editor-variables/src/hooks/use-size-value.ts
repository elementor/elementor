import { useEffect, useState } from 'react';
import type { PropType } from '@elementor/editor-props';

import { type SizeValue } from '../types';
import { AUTO_UNIT_KEY, CUSTOM_UNIT_KEY, getAvailableUnits, getDefaultUnit } from '../utils/settings';
import { formatSizeValue, parseSizeValue } from '../utils/transform-utils';

export const useSizeValue = (
	value: string,
	onChange: ( value: string ) => void,
	onUnitChange: ( unit: SizeValue[ 'unit' ] ) => void,
	propType?: PropType,
	propTypeKey?: string
) => {
	const defaultUnit = getDefaultUnit( propType );
	const units = getAvailableUnits( propType );

	const initialValue = parseSizeValue( value, defaultUnit, units, propTypeKey );
	const [ currentValue, setCurrentValue ] = useState< SizeValue >( initialValue );

	useEffect( () => {
		const output = computeOutputValue( currentValue );

		if ( output !== value ) {
			onChange( output );
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ currentValue ] );

	useEffect( () => {
		if ( currentValue.unit === CUSTOM_UNIT_KEY ) {
			onUnitChange?.( currentValue.unit );
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [] );

	const setSize = ( newSize: string ) => {
		setCurrentValue( ( prev ) => {
			const { unit } = prev;

			if ( unit === AUTO_UNIT_KEY ) {
				return prev;
			}

			if ( unit === CUSTOM_UNIT_KEY ) {
				return {
					...prev,
					size: newSize,
				};
			}

			return {
				...prev,
				size: toStrictNumber( newSize ),
			};
		} );
	};

	const setUnit = ( unit: SizeValue[ 'unit' ] ) => {
		onUnitChange( unit );

		setCurrentValue( ( prev ) => ( {
			unit,
			size: unit === AUTO_UNIT_KEY ? null : prev.size,
		} ) );
	};

	return { currentValue, units, setSize, setUnit };
};

const toStrictNumber = ( value: string ) => {
	return value.trim() === '' ? null : Number( value );
};

const computeOutputValue = ( value: SizeValue ): string => {
	const { size, unit } = value;

	if ( unit === AUTO_UNIT_KEY ) {
		return 'auto';
	}

	if ( size === null ) {
		return '';
	}

	return formatSizeValue( value );
};
