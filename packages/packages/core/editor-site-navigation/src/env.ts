import { parseEnv } from '@elementor/env';

type SiteNavigationEnv = {
	can_access_site_content_panel: boolean;
	is_pages_panel_active: boolean;
};

export const { env } = parseEnv< SiteNavigationEnv >(
	'@elementor/editor-site-navigation',
	( envData ) => envData as SiteNavigationEnv
);
