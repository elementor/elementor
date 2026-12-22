import { useCallback } from 'react';
import { type ExtendedOption, isUnitExtendedOption, useTypingBuffer } from '@elementor/editor-controls';

import { type SizeValue } from '../types';

export const useUnitShortcuts = (
	unit: SizeValue[ 'unit' ],
	units: SizeValue[ 'unit' ][],
	onUnitMatched: ( unit: SizeValue[ 'unit' ] ) => void
) => {
	const { appendKey, startsWith } = useTypingBuffer();

	return useCallback(
		( event: React.KeyboardEvent< HTMLInputElement > ) => {
			const { key, altKey, ctrlKey, metaKey } = event;

			if ( altKey || ctrlKey || metaKey ) {
				return;
			}

			if ( isUnitExtendedOption( unit as ExtendedOption ) && ! isNaN( Number( key ) ) ) {
				const defaultUnit = units?.[ 0 ];
				if ( defaultUnit ) {
					onUnitMatched( defaultUnit );
				}
				return;
			}

			if ( ! /^[a-zA-Z%]$/.test( key ) ) {
				return;
			}

			event.preventDefault();

			const char = key.toLowerCase();
			const newBuffer = appendKey( char );

			const matched = units.find( ( u ) => startsWith( u, newBuffer ) );

			if ( matched ) {
				onUnitMatched( matched );
			}
		},
		[ unit, units, onUnitMatched, appendKey, startsWith ]
	);
};
