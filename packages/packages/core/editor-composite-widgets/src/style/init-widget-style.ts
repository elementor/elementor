import { injectIntoStyleTabContent } from '@elementor/editor-editing-panel';

import { isSelectedWidgetRoot } from '../closed-structure/is-selected-widget-root';
import { isRepeatedPart } from './apply-to-all/repeated-part';
import { RepeatedPartStyleTab } from './apply-to-all/repeated-part-style-tab';
import { WidgetStyleTab } from './widget-style-tab';

export function initWidgetStyle() {
	injectIntoStyleTabContent( {
		id: 'composite-widget-style',
		condition: ( { element } ) => isSelectedWidgetRoot( element ),
		component: WidgetStyleTab,
	} );

	injectIntoStyleTabContent( {
		id: 'composite-widget-repeated-part-style',
		condition: ( { element } ) => isRepeatedPart( element ),
		component: RepeatedPartStyleTab,
	} );
}
