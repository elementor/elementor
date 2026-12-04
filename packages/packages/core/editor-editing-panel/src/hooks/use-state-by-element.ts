import { useEffect, useRef, useState } from 'react';

import { useElement } from '../contexts/element-context';
import { getElementState, setElementState, subscribeToElementState } from '../element-panel-focus/element-state';

export const useStateByElement = < T >( key: string, initialValue: T ) => {
	const { element } = useElement();
	const initialValueRef = useRef( initialValue );
	const [ value, setValue ] = useState< T >( () => getElementState< T >( element.id, key ) ?? initialValue );

	initialValueRef.current = initialValue;

	useEffect( () => {
		return subscribeToElementState( element.id, key, () => {
			setValue( getElementState< T >( element.id, key ) ?? initialValueRef.current );
		} );
	}, [ element.id, key ] );

	const doUpdate = ( newValue: T ) => {
		setElementState( element.id, key, newValue );
		setValue( newValue );
	};

	return [ value, doUpdate ] as const;
};
