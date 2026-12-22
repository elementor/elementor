import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { getMixpanel } from '@elementor/events';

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

export const trackSiteContent = ( event: SiteContentEvent, data: Record< string, unknown > ) => {
	const { dispatchEvent, config } = getMixpanel();
	const eventName = config?.names?.siteContent?.[ event ];

	if ( ! eventName ) {
		return;
	}

	dispatchEvent?.( eventName, {
		location: isEditorExperienceEnabled() ? config?.locations?.sidebar : config?.locations?.topBar,
		...data,
	} );
};

export const trackSiteContentItemAction = (
	action: SiteContentItemAction,
	contentType: string,
	status: string | undefined,
	result: 'completed' | 'cancelled' = 'completed'
) => trackSiteContent( 'itemAction', { action, content_type: contentType, status, result } );
