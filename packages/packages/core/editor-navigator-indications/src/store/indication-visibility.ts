import { __privateUseListenTo as useListenTo, commandEndEvent } from '@elementor/editor-v1-adapters';

import { isCustomCssAvailable } from '../config';
import { type IndicationKind, isIndicationShown } from '../legacy/preferences';

export type IndicationVisibility = Record< IndicationKind, boolean >;

export function getIndicationVisibility(): IndicationVisibility {
	return {
		interactions: isIndicationShown( 'interactions' ),
		css: isCustomCssAvailable() && isIndicationShown( 'css' ),
	};
}

// Preferences change through the `document/elements/settings` command.
export function useIndicationVisibility() {
	return useListenTo( commandEndEvent( 'document/elements/settings' ), getIndicationVisibility );
}
