import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { getMixpanel } from '@elementor/events';

import { POPUPS_CONTENT_TYPE_SLUG } from '../components/panel/create-promotion/popups-upsell';

type SiteContentEvent =
	| 'sectionOpened'
	| 'addNew'
	| 'itemOpened'
	| 'itemAction'
	| 'search'
	| 'filterChanged'
	| 'sortChanged'
	| 'backClicked'
	| 'listExpanded';

export type SiteContentItemAction =
	| 'view'
	| 'rename'
	| 'duplicate'
	| 'set_as_homepage'
	| 'remove_as_homepage'
	| 'delete'
	| 'restore'
	| 'delete_permanently';

const POPUP_EVENT_VALUE = 'popup';

const toEventValue = ( value: unknown ) => ( value === POPUPS_CONTENT_TYPE_SLUG ? POPUP_EVENT_VALUE : value );

const toEventData = ( data: Record< string, unknown > ) =>
	Object.fromEntries( Object.entries( data ).map( ( [ key, value ] ) => [ key, toEventValue( value ) ] ) );

export const trackSiteContent = ( event: SiteContentEvent, data: Record< string, unknown > ) => {
	const { dispatchEvent, config } = getMixpanel();
	const eventName = config?.names?.siteContent?.[ event ];

	if ( ! eventName ) {
		return;
	}

	dispatchEvent?.( eventName, {
		location: isEditorExperienceEnabled() ? config?.locations?.sidebar : config?.locations?.topBar,
		...toEventData( data ),
	} );
};

export const trackSiteContentItemAction = (
	action: SiteContentItemAction,
	contentType: string,
	status: string | undefined,
	result: 'completed' | 'cancelled' = 'completed'
) => trackSiteContent( 'itemAction', { action, content_type: contentType, status, result } );
