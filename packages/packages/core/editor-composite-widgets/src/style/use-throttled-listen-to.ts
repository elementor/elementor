import { useEffect, useState } from 'react';
import { __privateListenTo as listenTo } from '@elementor/editor-v1-adapters';
import { throttleToFrame } from '@elementor/utils';

type EventDescriptors = Parameters< typeof listenTo >[ 0 ];

type Options = {
	enabled: boolean;
};

// A single change can fire the same event once per re-rendered element, so the snapshot is read once per frame.
export function useThrottledListenTo< T >(
	events: EventDescriptors,
	getSnapshot: () => T,
	deps: unknown[],
	{ enabled }: Options
): T {
	const [ snapshot, setSnapshot ] = useState( getSnapshot );

	useEffect( () => {
		if ( ! enabled ) {
			return;
		}

		const update = () => setSnapshot( getSnapshot() );
		const scheduleUpdate = throttleToFrame( update );

		update();

		const unsubscribe = listenTo( events, () => scheduleUpdate() );

		return () => {
			scheduleUpdate.cancel();
			unsubscribe();
		};
	}, deps ); // eslint-disable-line react-hooks/exhaustive-deps

	return snapshot;
}
