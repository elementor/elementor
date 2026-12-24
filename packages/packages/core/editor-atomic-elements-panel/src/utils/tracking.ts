import {
	ELEMENTS_PANEL_SELECTION,
	type ElementsPanelSelection,
	type ElementsPanelTab,
} from '@elementor/editor-elements-panel';

import { type ExtendedWindow } from '../types';

const PANEL_LOCATION = 'widget_panel';
const ATOMIC_PANEL = 'atomic';
const CLASSIC_PANEL = 'classic';
const SEARCH_EVENT = 'elementor/editor/elements-panel-search';

const TAB_EVENTS: Record< ElementsPanelTab, string > = {
	elements: 'v4_elements_tab',
	'my-widgets': 'v4_my_widgets_tab',
};

const track = ( eventName: string, data: Record< string, unknown > ) => {
	( window as unknown as ExtendedWindow ).elementorCommon?.eventsManager?.dispatchEvent?.( eventName, data );
};

const toPanelName = ( selection: ElementsPanelSelection ) =>
	selection === ELEMENTS_PANEL_SELECTION.ATOMIC ? ATOMIC_PANEL : CLASSIC_PANEL;

export function trackPanelSwitched( from: ElementsPanelSelection, to: ElementsPanelSelection ) {
	track( 'elements_panel_switched', {
		from_panel: toPanelName( from ),
		to_panel: toPanelName( to ),
		location: PANEL_LOCATION,
	} );
}

export function trackSectionToggled( section: string, isExpanded: boolean ) {
	track( 'elements_panel_section_toggled', {
		panel: ATOMIC_PANEL,
		section,
		is_expanded: isExpanded,
		location: PANEL_LOCATION,
	} );
}

export function trackTabClicked( tab: ElementsPanelTab ) {
	track( TAB_EVENTS[ tab ], { panel: ATOMIC_PANEL, location: PANEL_LOCATION } );
}

export function trackFavoriteToggled( widgetType: string, isAdded: boolean ) {
	track( 'atomic_element_favorite_toggled', {
		panel: ATOMIC_PANEL,
		element_name: widgetType,
		action: isAdded ? 'add' : 'remove',
		location: PANEL_LOCATION,
	} );
}

export function trackSearch( userInput: string, resultsCount: number ) {
	window.dispatchEvent(
		new CustomEvent( SEARCH_EVENT, { detail: { userInput, resultsCount, panel: ATOMIC_PANEL } } )
	);
}

export function getAtomicAddContext( category: string, fromSearch: boolean, addMethod: 'click' | 'drag' ) {
	return {
		panel: ATOMIC_PANEL,
		tab: 'elements',
		category,
		add_method: addMethod,
		from_search: fromSearch,
		switched_from_atomic: false,
	};
}

export type AddContext = ReturnType< typeof getAtomicAddContext >;
