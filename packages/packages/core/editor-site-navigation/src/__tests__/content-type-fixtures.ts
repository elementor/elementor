import { PopupTemplateIcon } from '@elementor/icons';

import { type SiteContentType } from '../content-types';

export function createPopupsContentType( overrides: Partial< SiteContentType > = {} ): SiteContentType {
	return {
		slug: 'popups',
		labels: { singular_name: 'Popup', plural_name: 'Popups' },
		icon: PopupTemplateIcon,
		hubSubtitle: 'Popup content',
		priority: 100,
		restBase: 'elementor_library',
		restQueryParams: { elementor_site_content_popups: '1' },
		capability: 'edit_posts',
		supportsView: false,
		messages: {
			cannotEdit: 'You cannot edit this popup.',
			deleteDialogBody: 'The popup will be deleted.',
			emptyTitle: 'No popups yet',
			emptyDescription: 'Create your first popup.',
			emptyCta: 'Create a popup',
		},
		...overrides,
	};
}
