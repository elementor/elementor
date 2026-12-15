import { type Unit } from '@elementor/editor-controls';
import { type PropType, sizePropTypeUtil } from '@elementor/editor-props';

import { type ExtendedUnit, type SizeValue } from '../types';
import { isCoreAtLeast } from './is-core-at-least';

type SizePropTypeSettings = {
	available_units?: SizeValue[ 'unit' ][];
	default_unit?: Unit;
};

export const DEFAULT_UNIT: Unit = 'px';
export const CUSTOM_UNIT_KEY = 'custom';
export const AUTO_UNIT_KEY = 'auto';

const DEFAULT_UNITS: Unit[] = [ 'px', '%', 'em', 'rem', 'ch', 'vw', 'vh', 's', 'ms' ];
const EXTENDED_UNITS: ExtendedUnit[] = [ AUTO_UNIT_KEY, CUSTOM_UNIT_KEY ];

const allUnits = [ ...DEFAULT_UNITS, ...EXTENDED_UNITS ];

export const getAvailableUnits = ( propType?: PropType ) => {
	if ( ! propType ) {
		return normalizeUnits( allUnits );
	}

	const settings = extractSettings( propType );

	if ( ! Array.isArray( settings.available_units ) || settings.available_units.length === 0 ) {
		return normalizeUnits( allUnits );
	}

	return normalizeUnits( settings.available_units );
};

export const getDefaultUnit = ( propType?: PropType ): Unit => {
	if ( ! propType ) {
		return DEFAULT_UNIT;
	}

	return extractSettings( propType )?.default_unit ?? DEFAULT_UNIT;
};

const extractSettings = ( propType?: PropType ): SizePropTypeSettings => {
	if ( propType?.kind !== 'union' ) {
		return {};
	}

	const sizeBranch = propType.prop_types[ sizePropTypeUtil.key ];
	if ( sizeBranch ) {
		return sizeBranch.settings as SizePropTypeSettings;
	}

	for ( const branch of Object.values( propType.prop_types ) ) {
		const settings = branch?.settings as SizePropTypeSettings | null;
		if ( settings && Array.isArray( settings.available_units ) ) {
			return settings;
		}
	}

	return {};
};

const normalizeUnits = ( units: SizeValue[ 'unit' ][] ): SizeValue[ 'unit' ][] => {
	if ( isCoreAtLeast( '3.35' ) ) {
		return units;
	}

	return units.filter( ( unit ) => unit !== CUSTOM_UNIT_KEY );
};
