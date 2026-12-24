import { useState } from 'react';
import { type PropValue, type SizePropValue } from '@elementor/editor-props';

type SizeUnit = SizePropValue[ 'value' ][ 'unit' ];

type PickedUnit = {
	unit: SizeUnit;
	inheritedKey: string;
};

export const usePickedUnit = ( inheritedValue: PropValue ) => {
	const inheritedKey = JSON.stringify( inheritedValue ?? null );
	const [ picked, setPicked ] = useState< PickedUnit | null >( null );

	const setPickedUnit = ( unit: SizeUnit | null ) => setPicked( unit ? { unit, inheritedKey } : null );

	return {
		pickedUnit: picked?.inheritedKey === inheritedKey ? picked.unit : null,
		setPickedUnit,
	};
};
