import { useEffect, useRef, useState } from 'react';
import { getSessionStorageItem, setSessionStorageItem } from '@elementor/session';

import { useElement } from '../contexts/element-context';

export const useStateByElement = < T >( key: string, initialValue: T ) => {
	const { element } = useElement();
	const lookup = `elementor/editor-state/${ element.id }/${ key }`;
	const [ value, setValue ] = useState< T >( () => getSessionStorageItem< T >( lookup ) ?? initialValue );
	const initialValueRef = useRef( initialValue );

	initialValueRef.current = initialValue;

	// `setSessionStorageItem` dispatches a `storage` event, so a value written from elsewhere (e.g.
	// `focusElementPanel`) shows at once. Also reads the new element's value when the element changes.
	useEffect( () => {
		const read = () => setValue( getSessionStorageItem< T >( lookup ) ?? initialValueRef.current );
		const onStorage = ( event: StorageEvent ) => {
			if ( event.key === lookup && event.storageArea === sessionStorage ) {
				read();
			}
		};

		read();
		window.addEventListener( 'storage', onStorage );

		return () => window.removeEventListener( 'storage', onStorage );
	}, [ lookup ] );

	const doUpdate = ( newValue: T ) => {
		setSessionStorageItem( lookup, newValue );
		setValue( newValue );
	};

	return [ value, doUpdate ] as const;
};
