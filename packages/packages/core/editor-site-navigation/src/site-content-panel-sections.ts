import { type Slug } from './api/post';
import { getSiteContentType } from './content-types';

export type SiteContentPanelSectionDescriptor = {
	id: string;
	label: string;
};

export const SITE_CONTENT_PANEL_SECTIONS_FILTER_POPOVER_WIDTH_PX = 280;

export function getSiteContentPanelSectionDescriptors(
	accessiblePostTypes: Slug[]
): SiteContentPanelSectionDescriptor[] {
	return accessiblePostTypes.map( ( slug ) => ( {
		id: slug,
		label: getSiteContentType( slug ).labels.plural_name,
	} ) );
}

export function hasHiddenSiteContentPanelSections( hiddenSectionIds: ReadonlySet< string > ): boolean {
	return hiddenSectionIds.size > 0;
}
