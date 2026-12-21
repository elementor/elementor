import { GLOBAL_CUSTOM_SIZE_VARIABLE_KEY } from '../prop-types/size-variable-prop-type';
import { getSupportedUnits } from '../sync/get-supported-units';
import type { SizeValue } from '../types';
import { DEFAULT_UNIT } from './settings';

export const parseSizeValue = (
	value: string | SizeValue,
	defaultUnit?: SizeValue[ 'unit' ],
	unitsLookup?: string[],
	propTypeKey?: string
): SizeValue => {
	if ( propTypeKey && propTypeKey === GLOBAL_CUSTOM_SIZE_VARIABLE_KEY ) {
		return {
			size: value as string,
			unit: 'custom',
		};
	}

	if ( 'string' !== typeof value ) {
		if ( value?.unit === 'custom' ) {
			return value;
		}

		if ( value.unit === 'auto' ) {
			return {
				size: null,
				unit: value.unit,
			};
		}

		return value;
	}

	const EMPTY_VALUE = {
		size: null,
		unit: defaultUnit ?? DEFAULT_UNIT,
	};

	const unitsToCheck = unitsLookup ?? getSupportedUnits();

	if ( value === 'auto' ) {
		if ( unitsToCheck.includes( value ) ) {
			return {
				size: '',
				unit: value,
			};
		}

		return EMPTY_VALUE;
	}

	const match = value.match( /^(-?\d*\.?\d+)([a-z%]+)$/i );

	if ( match ) {
		const size = parseFloat( match[ 1 ] );
		const unit = match[ 2 ] as SizeValue[ 'unit' ];

		if ( unitsToCheck.includes( unit ) ) {
			return { size, unit };
		}
	}

	return EMPTY_VALUE;
};

export const formatSizeValue = ( { size, unit }: SizeValue ): string => {
	if ( unit === 'auto' ) {
		return 'auto';
	}

	if ( unit === 'custom' ) {
		return size as string;
	}

	return `${ size ?? '' }${ unit }`;
};
