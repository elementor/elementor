import { useEffect, useMemo } from 'react';

export type HeaderTransition = 'to-part' | 'to-widget' | null;

type Selection = {
	rootId: string;
	isPartSelected: boolean;
};

// Kept outside the component, because the panel header can remount when the selection changes.
let previousSelection: Selection | null = null;

export function useHeaderTransition( elementId: string, rootId: string, isPartSelected: boolean ): HeaderTransition {
	// Worked out once per selection, so a re-render (e.g. a settings change) doesn't cut the animation short.
	// eslint-disable-next-line react-hooks/exhaustive-deps
	const transition = useMemo( () => getTransition( previousSelection, { rootId, isPartSelected } ), [ elementId ] );

	useEffect( () => {
		// The header can render once before the widget is resolved; that render isn't a selection.
		if ( ! rootId ) {
			return;
		}

		previousSelection = { rootId, isPartSelected };
	}, [ rootId, isPartSelected ] );

	return transition;
}

function getTransition( previous: Selection | null, current: Selection ): HeaderTransition {
	const wasPartOfSameWidget = previous?.rootId === current.rootId && previous.isPartSelected;

	if ( current.isPartSelected ) {
		return wasPartOfSameWidget ? null : 'to-part';
	}

	return wasPartOfSameWidget ? 'to-widget' : null;
}

export function resetHeaderTransition() {
	previousSelection = null;
}
