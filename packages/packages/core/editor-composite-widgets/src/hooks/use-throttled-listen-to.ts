import { useEffect, useState } from 'react';
import { __privateListenTo as listenTo } from '@elementor/editor-v1-adapters';
import { throttleToFrame } from '@elementor/utils';

type EventDescriptors = Parameters< typeof listenTo >[ 0 ];

type Options< T > = {
	enabled?: boolean;
	isEqual?: ( previous: T, next: T ) => boolean;
	// Read without waiting for the next frame, for values that controlled inputs depend on while typing.
	immediateEvents?: EventDescriptors;
};

// A single change can fire the same event once per re-rendered element, so the snapshot is read once per frame.
export function useThrottledListenTo< T >(
	events: EventDescriptors,
	getSnapshot: () => T,
	deps: unknown[],
	{ enabled = true, isEqual, immediateEvents }: Options< T > = {}
): T {
	const [ snapshot, setSnapshot ] = useState( getSnapshot );

	useEffect( () => {
		if ( ! enabled ) {
			return;
		}

		const update = () =>
			setSnapshot( ( previous ) => {
				const next = getSnapshot();

				return isEqual?.( previous, next ) ? previous : next;
			} );
		const scheduleUpdate = throttleToFrame( update );

		update();

		const unsubscribe = listenTo( events, () => scheduleUpdate() );
		const unsubscribeImmediate = immediateEvents && listenTo( immediateEvents, update );

		return () => {
			scheduleUpdate.cancel();
			unsubscribe();
			unsubscribeImmediate?.();
		};
	}, deps ); // eslint-disable-line react-hooks/exhaustive-deps

	return snapshot;
}
