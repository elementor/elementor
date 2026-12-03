import { useEffect, useState } from 'react';
import { getSessionStorageItem, setSessionStorageItem } from '@elementor/session';

import { useElement } from '../contexts/element-context';

export const useStateByElement = < T >( key: string, initialValue: T ) => {
	const { element } = useElement();
	const lookup = `elementor/editor-state/${ element.id }/${ key }`;
	const [ value, setValue ] = useState( () => {
		const storedValue = getSessionStorageItem< T >( lookup );

		return storedValue ?? initialValue;
	} );

	useEffect( () => {
		const abortController = new AbortController();

		window.addEventListener(
			'storage',
			( event ) => {
				if ( event.key !== lookup || event.storageArea !== sessionStorage ) {
					return;
				}

				const storedValue = getSessionStorageItem< T >( lookup );
				setValue( storedValue ?? initialValue );
			},
			{ signal: abortController.signal }
		);

		return () => abortController.abort();
	}, [ lookup, initialValue ] );

	const doUpdate = ( newValue: T ) => {
		setSessionStorageItem( lookup, newValue );
		setValue( newValue );
	};

	return [ value, doUpdate ] as const;
};
