import { type PropType } from '@elementor/editor-props';

import { getAvailableUnits } from './settings';
import { parseSizeValue } from './transform-utils';

type Variable = { value: string };

export function isPropTypeCompatible( propType: PropType, variable: Variable ) {
	const availableUnits = getAvailableUnits( propType );
	const { unit } = parseSizeValue( variable.value );

	return availableUnits.includes( unit );
}
