import { type RefObject, useCallback, useRef } from 'react';

export const useSizeFieldRefs = ( externalRef?: RefObject< HTMLElement | null > ) => {
	const anchorRef = useRef< HTMLElement | null >( null );

	const setAnchorRef = useCallback(
		( el: HTMLElement | null ) => {
			anchorRef.current = externalRef?.current ?? el;
		},
		[ externalRef ]
	);

	return { anchorRef, setAnchorRef };
};
